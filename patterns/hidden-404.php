<?php
/**
 * Title: Address unknown
 * Slug: barqiya/hidden-404
 * Inserter: no
 *
 * @package Barqiya
 */

?>
<!-- wp:group {"className":"barqiya-form","layout":{"type":"default"}} -->
<div class="wp-block-group barqiya-form"><!-- wp:group {"className":"barqiya-message","layout":{"type":"default"}} -->
<div class="wp-block-group barqiya-message"><!-- wp:paragraph {"textColor":"stamp","fontSize":"x-large","fontFamily":"tape"} -->
<p class="has-stamp-color has-text-color has-tape-font-family has-x-large-font-size">404</p>
<!-- /wp:paragraph -->

<!-- wp:heading {"level":1,"className":"is-style-tape","fontSize":"xx-large"} -->
<h1 class="wp-block-heading is-style-tape has-xx-large-font-size"><?php echo esc_html__( 'Address unknown. Returned to sender.', 'barqiya' ); ?></h1>
<!-- /wp:heading -->

<!-- wp:paragraph -->
<p><?php echo esc_html__( 'The page has moved, or its address was written wrong. Search for it, or start from the first page.', 'barqiya' ); ?></p>
<!-- /wp:paragraph -->

<!-- wp:search {"label":"<?php echo esc_attr__( 'Search', 'barqiya' ); ?>","showLabel":false,"placeholder":"<?php echo esc_attr__( 'Two or three words', 'barqiya' ); ?>","buttonText":"<?php echo esc_attr__( 'Search', 'barqiya' ); ?>"} /-->

<!-- wp:buttons -->
<div class="wp-block-buttons"><!-- wp:button -->
<div class="wp-block-button"><a class="wp-block-button__link wp-element-button" href="<?php echo esc_url( home_url( '/' ) ); ?>"><?php echo esc_html__( 'Back to the first page', 'barqiya' ); ?></a></div>
<!-- /wp:button --></div>
<!-- /wp:buttons --></div>
<!-- /wp:group -->
</div>
<!-- /wp:group -->
