<?php
/**
 * Barqiya: a telegram for WordPress.
 *
 * @package Barqiya
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Loads the translations that come with the theme, and shows the theme's look in the editor.
 */
function barqiya_setup() {
	load_theme_textdomain( 'barqiya', get_template_directory() . '/languages' );
	add_editor_style( 'style.css' );
}
add_action( 'after_setup_theme', 'barqiya_setup' );

/**
 * The stylesheet.
 */
function barqiya_styles() {
	wp_enqueue_style( 'barqiya-style', get_stylesheet_uri(), array(), wp_get_theme()->get( 'Version' ) );
}
add_action( 'wp_enqueue_scripts', 'barqiya_styles' );

/**
 * Two words that the stylesheet writes, on the site and in the editor: the divider, and the mark of a sticky post.
 */
function barqiya_words() {
	$words = array(
		/* translators: Telegrams had no full stop. The word itself was sent, and here it divides two parts of a text. */
		'stop'   => _x( 'STOP', 'divider', 'barqiya' ),
		/* translators: The mark of a sticky post in the list. */
		'urgent' => _x( 'URGENT', 'sticky post', 'barqiya' ),
	);
	$css   = '';
	foreach ( $words as $name => $word ) {
		$css .= '--barqiya-' . $name . ':"' . preg_replace( '/["\\\\<>\r\n]/', '', $word ) . '";';
	}
	wp_register_style( 'barqiya-words', false, array(), wp_get_theme()->get( 'Version' ) );
	wp_add_inline_style( 'barqiya-words', ':root{' . $css . '}' );
	wp_enqueue_style( 'barqiya-words' );
}
add_action( 'enqueue_block_assets', 'barqiya_words' );

/**
 * Asks for the two typefaces of the first screen early. Which two depends on the language of the site.
 *
 * @param array $resources Files the browser is asked to load early.
 * @return array
 */
function barqiya_preload( $resources ) {
	$files = is_rtl() ? array( 'kawkab-mono-arabic-700', 'ibm-plex-sans-arabic-400' ) : array( 'ibm-plex-mono-latin-600', 'ibm-plex-sans-latin' );
	foreach ( $files as $file ) {
		$resources[] = array(
			'href'        => get_theme_file_uri( 'assets/fonts/' . $file . '.woff2' ),
			'as'          => 'font',
			'type'        => 'font/woff2',
			'crossorigin' => 'anonymous',
		);
	}
	return $resources;
}
add_filter( 'wp_preload_resources', 'barqiya_preload' );

/**
 * Looks that can be chosen in the editor, and the shelf of the theme's patterns.
 */
function barqiya_editor_choices() {
	$styles = array(
		'core/group'       => array(
			'telegram-form' => __( 'Telegram form', 'barqiya' ),
			'sheet'         => __( 'Sheet of paper', 'barqiya' ),
		),
		'core/heading'     => array( 'tape' => __( 'Paper tape', 'barqiya' ) ),
		'core/post-title'  => array( 'tape' => __( 'Paper tape', 'barqiya' ) ),
		'core/query-title' => array( 'tape' => __( 'Paper tape', 'barqiya' ) ),
		'core/paragraph'   => array( 'end-mark' => __( 'End mark', 'barqiya' ) ),
	);
	foreach ( $styles as $block => $looks ) {
		foreach ( $looks as $name => $label ) {
			register_block_style( $block, compact( 'name', 'label' ) );
		}
	}
	register_block_pattern_category( 'barqiya', array( 'label' => __( 'Barqiya', 'barqiya' ) ) );
}
add_action( 'init', 'barqiya_editor_choices' );

/**
 * A title on tape needs a strip behind each line, so its words go into an inline element.
 *
 * @param string $html  The heading.
 * @param array  $block The block it comes from.
 * @return string
 */
function barqiya_tape( $html, $block ) {
	$class = isset( $block['attrs']['className'] ) ? $block['attrs']['className'] : '';
	if ( false === strpos( $class, 'is-style-tape' ) ) {
		return $html;
	}
	return preg_replace( '~^(\s*<(h[1-6]|p)\b[^>]*>)(.*)(</\2>\s*)$~s', '$1<span class="barqiya-tape">$3</span>$4', $html, 1 );
}
add_filter( 'render_block_core/heading', 'barqiya_tape', 10, 2 );
add_filter( 'render_block_core/post-title', 'barqiya_tape', 10, 2 );
add_filter( 'render_block_core/query-title', 'barqiya_tape', 10, 2 );

/**
 * Under the title of an open post, the excerpt appears only when somebody wrote one: a cut from the text would say its first lines twice.
 *
 * @param string   $html     The excerpt.
 * @param array    $block    The block it comes from.
 * @param WP_Block $instance The block with its context.
 * @return string
 */
function barqiya_lead( $html, $block, $instance ) {
	$class = isset( $block['attrs']['className'] ) ? $block['attrs']['className'] : '';
	$post  = isset( $instance->context['postId'] ) ? $instance->context['postId'] : get_the_ID();
	return false !== strpos( $class, 'barqiya-lead' ) && ! has_excerpt( $post ) ? '' : $html;
}
add_filter( 'render_block_core/post-excerpt', 'barqiya_lead', 10, 3 );

/**
 * The stamp repeats the date that stands in the boxes, so screen readers pass over it.
 *
 * @param string $html  The group.
 * @param array  $block The block it comes from.
 * @return string
 */
function barqiya_stamp( $html, $block ) {
	if ( isset( $block['attrs']['className'] ) && 'barqiya-stamp' === $block['attrs']['className'] ) {
		$tags = new WP_HTML_Tag_Processor( $html );
		if ( $tags->next_tag() ) {
			$tags->set_attribute( 'aria-hidden', 'true' );
		}
		return $tags->get_updated_html();
	}
	return $html;
}
add_filter( 'render_block_core/group', 'barqiya_stamp', 10, 2 );
