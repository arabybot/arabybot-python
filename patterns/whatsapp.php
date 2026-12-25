<?php
/**
 * Title: Contact on WhatsApp
 * Slug: barqiya/whatsapp
 * Categories: barqiya, contact, call-to-action
 * Description: A card with a WhatsApp button and a phone button. Put your own number, with the country code, in place of the zeros in both links.
 * Keywords: whatsapp, phone, contact, chat
 * Viewport Width: 900
 *
 * @package Barqiya
 */

?>
<!-- wp:group {"className":"is-style-telegram-form","layout":{"type":"constrained","justifyContent":"left"}} -->
<div class="wp-block-group is-style-telegram-form"><!-- wp:heading {"className":"is-style-tape"} -->
<h2 class="wp-block-heading is-style-tape"><?php echo esc_html__( 'Write to us on WhatsApp', 'barqiya' ); ?></h2>
<!-- /wp:heading -->

<!-- wp:paragraph -->
<p><?php echo esc_html__( 'Send your question in one message: what you need, how many, and which city. We answer from ten in the morning to eight in the evening.', 'barqiya' ); ?></p>
<!-- /wp:paragraph -->

<!-- wp:buttons -->
<div class="wp-block-buttons"><!-- wp:button -->
<div class="wp-block-button"><a class="wp-block-button__link wp-element-button" href="https://wa.me/00000000000"><?php echo esc_html__( 'Write on WhatsApp', 'barqiya' ); ?></a></div>
<!-- /wp:button -->
<!-- wp:button {"className":"is-style-outline"} -->
<div class="wp-block-button is-style-outline"><a class="wp-block-button__link wp-element-button" href="tel:+00000000000"><?php echo esc_html__( 'Call us', 'barqiya' ); ?></a></div>
<!-- /wp:button --></div>
<!-- /wp:buttons --></div>
<!-- /wp:group -->
