<?php
/**
 * Title: Announcement
 * Slug: barqiya/announcement
 * Categories: barqiya, banner, call-to-action
 * Description: News in the shape of a telegram: who it is for, a title on tape, and one button.
 * Keywords: news, notice, banner
 * Viewport Width: 900
 *
 * @package Barqiya
 */

?>
<!-- wp:group {"className":"is-style-telegram-form","layout":{"type":"constrained","justifyContent":"left"}} -->
<div class="wp-block-group is-style-telegram-form"><!-- wp:paragraph {"textColor":"stamp","fontSize":"small"} -->
<p class="has-stamp-color has-text-color has-small-font-size"><?php echo esc_html__( 'To our customers', 'barqiya' ); ?></p>
<!-- /wp:paragraph -->

<!-- wp:heading {"className":"is-style-tape","fontSize":"xx-large"} -->
<h2 class="wp-block-heading is-style-tape has-xx-large-font-size"><?php echo esc_html__( 'We have moved to a larger shop', 'barqiya' ); ?></h2>
<!-- /wp:heading -->

<!-- wp:paragraph -->
<p><?php echo esc_html__( 'From the first of the month you will find us two doors down, with the same telephone number and the same people.', 'barqiya' ); ?></p>
<!-- /wp:paragraph -->

<!-- wp:buttons -->
<div class="wp-block-buttons"><!-- wp:button -->
<div class="wp-block-button"><a class="wp-block-button__link wp-element-button" href="#"><?php echo esc_html__( 'See the new address', 'barqiya' ); ?></a></div>
<!-- /wp:button --></div>
<!-- /wp:buttons --></div>
<!-- /wp:group -->
