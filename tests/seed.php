<?php
/**
 * Fills an empty WordPress with the demo: wp eval-file tests/seed.php ar|en
 *
 * @package Barqiya
 */

$lang = $args[0];
$demo = json_decode( file_get_contents( __DIR__ . "/demo/$lang.json" ), true );
require_once ABSPATH . 'wp-admin/includes/image.php';

foreach ( get_posts( array( 'post_type' => array( 'post', 'page' ), 'numberposts' => -1, 'post_status' => 'any' ) ) as $old ) {
	wp_delete_post( $old->ID, true );
}
update_option( 'blogname', $demo['title'] );
update_option( 'blogdescription', $demo['description'] );
update_option( 'permalink_structure', '/%postname%/' );
update_option( 'posts_per_page', 6 );
update_option( 'timezone_string', 'Africa/Cairo' );
wp_update_user( array( 'ID' => 1, 'display_name' => $demo['author'], 'description' => $demo['bio'] ) );

foreach ( $demo['posts'] as $n => $p ) {
	$term = term_exists( $p['tag'], 'category' );
	$term = $term ? $term : wp_insert_term( $p['tag'], 'category', array( 'slug' => 'topic-' . $n ) );
	$id   = wp_insert_post(
		wp_slash(
			array(
				'post_title'    => $p['title'],
				'post_name'     => $p['slug'],
				'post_content'  => $p['content'],
				'post_excerpt'  => $p['excerpt'],
				'post_date'     => $p['date'] . ' 10:00:00',
				'post_status'   => 'publish',
				'post_author'   => 1,
				'post_category' => array( (int) $term['term_id'] ),
			)
		)
	);
	if ( $p['sticky'] ) {
		stick_post( $id );
	}
	if ( $p['image'] ) {
		$file = wp_upload_bits( $p['image'], null, file_get_contents( __DIR__ . '/demo/images/' . $p['image'] ) );
		$pic  = wp_insert_attachment( array( 'post_mime_type' => 'image/jpeg', 'post_title' => $p['title'], 'post_excerpt' => $p['caption'], 'post_status' => 'inherit' ), $file['file'], $id );
		wp_update_attachment_metadata( $pic, wp_generate_attachment_metadata( $pic, $file['file'] ) );
		set_post_thumbnail( $id, $pic );
	}
}
wp_insert_comment( array( 'comment_post_ID' => $id, 'comment_author' => $demo['author'], 'comment_author_email' => 'demo@example.com', 'comment_content' => $demo['description'], 'comment_approved' => 1, 'comment_date' => '2026-12-01 10:00:00' ) );

$shop = WP_Block_Patterns_Registry::get_instance()->get_registered( 'barqiya/page-shop' );
wp_insert_post( wp_slash( array( 'post_type' => 'page', 'post_title' => $demo['shop'], 'post_name' => 'shop', 'post_status' => 'publish', 'post_content' => $shop['content'], 'page_template' => 'page-wide' ) ) );
wp_insert_post( wp_slash( array( 'post_type' => 'page', 'post_title' => $demo['about'], 'post_name' => 'about', 'post_status' => 'publish', 'post_content' => $demo['about_text'] ) ) );
flush_rewrite_rules();
echo count( $demo['posts'] ), " posts\n";
