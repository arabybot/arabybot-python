<?php
/**
 * Title: Footer
 * Slug: barqiya/footer
 * Categories: footer
 * Block Types: core/template-part/footer
 *
 * @package Barqiya
 */

?>
<!-- wp:group {"className":"barqiya-foot","layout":{"type":"flex","orientation":"vertical","justifyContent":"center"}} -->
<div class="wp-block-group barqiya-foot"><!-- wp:site-title {"level":0} /-->

<!-- wp:paragraph {"fontSize":"small","textColor":"soft"} -->
<p class="has-soft-color has-text-color has-small-font-size">© <?php echo esc_html( wp_date( 'Y' ) ); ?> · <a href="<?php echo esc_url( __( 'https://wordpress.org/', 'barqiya' ) ); ?>"><?php echo esc_html__( 'Powered by WordPress', 'barqiya' ); ?></a> · <a href="<?php echo esc_url( get_feed_link() ); ?>"><?php echo esc_html__( 'Feed', 'barqiya' ); ?></a></p>
<!-- /wp:paragraph --></div>
<!-- /wp:group -->
