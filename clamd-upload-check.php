<?php
/**
 * Plugin Name:       ClamAV Upload Check
 * Description:       Asks your own ClamAV about every file a visitor or a user sends to WordPress, before any plugin sees it.
 * Version:           1.0.0
 * Requires at least: 6.0
 * Requires PHP:      7.4
 * Author:            ArabyHost
 * Author URI:        https://arabyhost.com/en/
 * License:           GPL-2.0-or-later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 *
 * One file, no settings page and no table. Works from wp-content/mu-plugins or wp-content/plugins.
 * Settings go into wp-config.php:
 *
 *   define( 'CLAMD_ADDRESS', 'unix:///run/clamav/clamd.ctl' ); // or 'tcp://127.0.0.1:3310'
 *   define( 'CLAMD_WHEN_UNSURE', 'allow' );                    // the default is 'refuse'
 *
 * This project is not affiliated with ClamAV, a trademark of Cisco Systems, Inc.
 *
 * @package ClamdUploadCheck
 */

namespace ArabyHost\ClamdUploadCheck;

if ( ! defined( 'ABSPATH' ) || defined( __NAMESPACE__ . '\VERSION' ) ) {
	return;
}

const VERSION = '1.0.0';
const PLACES  = array( '/run/clamav/clamd.ctl', '/run/clamd.scan/clamd.sock', '/var/run/clamav/clamd.sock', '/var/run/clamd.scan/clamd.sock' );
const WAIT    = 5;  // seconds to reach clamd.
const PATIENT = 60; // seconds for clamd to look at one file.

/**
 * Where clamd listens: what wp-config.php says, or the first socket of the usual places that exists.
 */
function address(): string {
	if ( defined( 'CLAMD_ADDRESS' ) && CLAMD_ADDRESS ) {
		return (string) CLAMD_ADDRESS;
	}
	foreach ( PLACES as $path ) {
		if ( @file_exists( $path ) ) { // phpcs:ignore WordPress.PHP.NoSilencedErrors -- open_basedir may forbid the look.
			return 'unix://' . $path;
		}
	}

	return 'tcp://127.0.0.1:3310';
}

/**
 * Opens a connection to clamd. Null when nobody answers.
 *
 * @return resource|null
 */
function connect() {
	$line = @stream_socket_client( address(), $number, $reason, WAIT ); // phpcs:ignore WordPress.PHP.NoSilencedErrors -- the caller reports it.
	if ( ! $line ) {
		return null;
	}
	stream_set_timeout( $line, PATIENT );

	return $line;
}

/**
 * Sends one file to clamd piece by piece, so clamd needs no right to read it and may run on another machine.
 *
 * @param resource $file An open file.
 * @return string '' for a clean file, 'FOUND <name>' or 'UNSURE <reason>'.
 */
function ask( $file ): string {
	$line = connect();
	if ( ! $line ) {
		return 'UNSURE clamd does not answer at ' . address();
	}
	$sent = @fwrite( $line, "zINSTREAM\0" ); // phpcs:ignore
	while ( $sent && ! feof( $file ) ) {
		$piece = (string) fread( $file, 65536 ); // phpcs:ignore WordPress.WP.AlternativeFunctions -- a stream, not a file of WordPress.
		if ( '' === $piece ) {
			continue;
		}
		$piece = pack( 'N', strlen( $piece ) ) . $piece;
		while ( '' !== $piece ) {
			$sent = @fwrite( $line, $piece ); // phpcs:ignore
			if ( ! $sent ) {
				break 2; // clamd hangs up when a file is longer than its StreamMaxLength, and says so in its answer.
			}
			$piece = (string) substr( $piece, $sent );
		}
	}
	if ( $sent ) {
		@fwrite( $line, pack( 'N', 0 ) ); // phpcs:ignore
	}
	$answer = trim( (string) stream_get_contents( $line ), "\0\n " );
	$late   = stream_get_meta_data( $line )['timed_out'];
	fclose( $line ); // phpcs:ignore WordPress.WP.AlternativeFunctions

	if ( 'stream: OK' === $answer ) {
		return '';
	}
	if ( preg_match( '/^stream: (.+) FOUND$/', $answer, $found ) ) {
		return 'FOUND ' . $found[1];
	}

	return 'UNSURE ' . ( $late ? 'clamd took longer than ' . PATIENT . ' seconds' : ( '' !== $answer ? $answer : 'clamd closed the connection' ) );
}

/**
 * Looks at one file and writes down what was refused.
 *
 * @param string $path Where the file is.
 * @param string $name What its sender called it.
 * @return string '' when the file may stay, otherwise 'infected' or 'unsure'.
 */
function verdict( string $path, string $name ): string {
	$file = @fopen( $path, 'rb' ); // phpcs:ignore
	$said = $file ? ask( $file ) : 'UNSURE the file cannot be read';
	if ( $file ) {
		fclose( $file ); // phpcs:ignore WordPress.WP.AlternativeFunctions
	}

	return judge( $said, $name );
}

/**
 * Turns clamd's answer into a decision.
 *
 * @param string $said '' or what ask() found out.
 * @param string $name What the sender called the file.
 */
function judge( string $said, string $name ): string {
	if ( '' === $said ) {
		return '';
	}
	$infected = 0 === strpos( $said, 'FOUND ' );
	$allowed  = ! $infected && defined( 'CLAMD_WHEN_UNSURE' ) && 'allow' === CLAMD_WHEN_UNSURE;
	$reason   = substr( $said, $infected ? 6 : 7 );
	$shown    = preg_replace( '/[^\P{C}]+/u', ' ', $name ) ?? '(name not readable)'; // no line breaks of a stranger in the log.
	error_log( sprintf( 'ClamAV Upload Check: %s "%s": %s', $infected ? 'infected' : ( $allowed ? 'let through unchecked' : 'refused unchecked' ), substr( $shown, 0, 200 ), $reason ) ); // phpcs:ignore

	tell( array( $name, $infected, $reason, $allowed ) );

	return $allowed ? '' : ( $infected ? 'infected' : 'unsure' );
}

/**
 * Tells other code about a file that was not clean or could not be checked. The files of a request are looked at before
 * plugins load, so what is known by then waits until they are there.
 *
 * @param array $result The name its sender gave, whether it is infected, the reason, and whether it was let through.
 */
function tell( array $result ): void {
	if ( ! did_action( 'init' ) ) {
		add_action(
			'init',
			static function () use ( $result ) {
				do_action_ref_array( 'clamd_upload_check_result', $result );
			}
		);
		return;
	}
	do_action_ref_array( 'clamd_upload_check_result', $result );
}

/**
 * The sentence for whoever sent the file, in the language of the page.
 *
 * @param string $why 'infected' or 'unsure'.
 */
function sentence( string $why ): string {
	$sentences = array(
		'en' => array(
			'infected' => 'This file was not accepted: the virus scanner found something in it.',
			'unsure'   => 'This file was not accepted: it could not be checked for viruses. Please try again later.',
		),
		'ar' => array(
			'infected' => 'لم يُقبل هذا الملف: وجد فاحص الفيروسات شيئًا فيه.',
			'unsure'   => 'لم يُقبل هذا الملف: تعذّر فحصه من الفيروسات. حاول مرة أخرى لاحقًا.',
		),
		'fr' => array(
			'infected' => 'Ce fichier n’a pas été accepté : l’antivirus y a trouvé quelque chose.',
			'unsure'   => 'Ce fichier n’a pas été accepté : l’antivirus n’a pas pu le vérifier. Réessayez plus tard.',
		),
	);

	return ( $sentences[ substr( determine_locale(), 0, 2 ) ] ?? $sentences['en'] )[ $why ];
}

/**
 * Goes through one entry of $_FILES, however deep a form nests its fields, and takes away what may not stay.
 *
 * @param mixed $name  The names the sender gave.
 * @param mixed $path  Where PHP put the files.
 * @param mixed $error PHP's error codes.
 * @param mixed $size  The sizes.
 */
function clean( $name, &$path, &$error, &$size ): void {
	if ( is_array( $path ) ) {
		foreach ( array_keys( $path ) as $key ) {
			clean( $name[ $key ] ?? '', $path[ $key ], $error[ $key ], $size[ $key ] );
		}
		return;
	}
	if ( UPLOAD_ERR_OK !== $error || ! is_string( $path ) || ! is_uploaded_file( $path ) ) {
		return;
	}
	$refused = verdict( $path, (string) $name );
	if ( '' === $refused ) {
		return;
	}
	@unlink( $path ); // phpcs:ignore
	refused( $refused );
	$path  = '';
	$size  = 0;
	$error = UPLOAD_ERR_EXTENSION; // "A PHP extension stopped the file upload": the code every form plugin already knows how to refuse.
}

/**
 * Remembers why a file of this request was refused.
 *
 * @param string|null $why 'infected' or 'unsure', to remember it.
 */
function refused( ?string $why = null ): string {
	static $last = '';
	if ( null !== $why ) {
		$last = $why;
	}

	return $last;
}

/**
 * Every file of the request, before any other plugin or theme sees it.
 */
function check_request(): void {
	if ( empty( $_FILES ) ) {
		return;
	}
	foreach ( array_keys( $_FILES ) as $field ) {
		if ( isset( $_FILES[ $field ]['tmp_name'] ) ) {
			clean( $_FILES[ $field ]['name'] ?? '', $_FILES[ $field ]['tmp_name'], $_FILES[ $field ]['error'], $_FILES[ $field ]['size'] ); // phpcs:ignore
		}
	}
}
check_request();

// WordPress's own screens say why, instead of "File upload stopped by extension".
add_filter(
	'wp_handle_upload_prefilter',
	static function ( $file ) {
		if ( is_array( $file ) && UPLOAD_ERR_EXTENSION === ( $file['error'] ?? 0 ) && '' !== refused() ) {
			$file['error'] = sentence( refused() );
		}

		return $file;
	},
	1
);

// Files that do not come through $_FILES: the raw body of the REST API, and what WordPress or a plugin fetches from an address.
add_filter(
	'wp_handle_sideload_prefilter',
	static function ( $file ) {
		if ( is_array( $file ) && empty( $file['error'] ) && ! empty( $file['tmp_name'] ) ) {
			$refused = verdict( (string) $file['tmp_name'], (string) ( $file['name'] ?? '' ) );
			if ( '' !== $refused ) {
				$file['error'] = sentence( $refused );
			}
		}

		return $file;
	},
	1
);

// Files that a program hands over as a string: XML-RPC, and plugins that call wp_upload_bits().
add_filter(
	'wp_upload_bits',
	static function ( $upload ) {
		if ( ! is_array( $upload ) || ! isset( $upload['bits'] ) || ! is_string( $upload['bits'] ) ) {
			return $upload;
		}
		$file = fopen( 'php://temp', 'w+b' ); // phpcs:ignore
		fwrite( $file, $upload['bits'] ); // phpcs:ignore
		rewind( $file );
		$refused = judge( ask( $file ), (string) ( $upload['name'] ?? '' ) );
		fclose( $file ); // phpcs:ignore

		return '' === $refused ? $upload : sentence( $refused );
	},
	1
);

// Tools > Site Health says whether clamd answers, which is the only thing that can go wrong quietly.
add_filter(
	'site_status_tests',
	static function ( $tests ) {
		$tests['direct']['clamd_upload_check'] = array(
			'label' => __( 'ClamAV checks what is uploaded', 'clamd-upload-check' ),
			'test'  => __NAMESPACE__ . '\site_health',
		);

		return $tests;
	}
);

/**
 * One of clamd's short commands and its answer. Empty when nobody answers.
 *
 * @param string $what PING or VERSION.
 */
function command( string $what ): string {
	$line = connect();
	if ( ! $line ) {
		return '';
	}
	fwrite( $line, "z$what\0" ); // phpcs:ignore
	$answer = trim( (string) stream_get_contents( $line ), "\0\n " );
	fclose( $line ); // phpcs:ignore

	return $answer;
}

/**
 * The answer for Tools > Site Health.
 */
function site_health(): array {
	$works   = 'PONG' === command( 'PING' );
	$version = $works ? command( 'VERSION' ) : '';
	if ( 0 !== strpos( $version, 'ClamAV' ) ) {
		$version = 'PONG'; // newer versions let an administrator, or a distribution, switch the VERSION command off.
	}
	$loose = defined( 'CLAMD_WHEN_UNSURE' ) && 'allow' === CLAMD_WHEN_UNSURE;

	return array(
		'label'       => $works ? __( 'ClamAV checks what is uploaded', 'clamd-upload-check' ) : __( 'ClamAV does not answer', 'clamd-upload-check' ),
		'status'      => $works ? 'good' : 'critical',
		'badge'       => array(
			'label' => __( 'Security', 'clamd-upload-check' ),
			'color' => 'blue',
		),
		'description' => '<p>' . esc_html(
			$works
				/* translators: 1: address, 2: version of ClamAV and the date of its signatures. */
				? sprintf( __( 'clamd answers at %1$s: %2$s', 'clamd-upload-check' ), address(), $version )
				/* translators: %s: address. */
				: sprintf( __( 'Nobody answers at %s. Start clamd, or write its address into wp-config.php as CLAMD_ADDRESS.', 'clamd-upload-check' ), address() )
		) . '</p>' . ( $works ? '' : '<p>' . esc_html( $loose ? __( 'Until then files are accepted without a check.', 'clamd-upload-check' ) : __( 'Until then no file is accepted.', 'clamd-upload-check' ) ) . '</p>' ),
		'test'        => 'clamd_upload_check',
	);
}
