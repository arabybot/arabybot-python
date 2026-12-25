<?php
/**
 * Title: Price list
 * Slug: barqiya/price-list
 * Categories: barqiya, services
 * Description: A table of products or services with their prices.
 * Keywords: price, table, menu, products
 * Viewport Width: 900
 *
 * @package Barqiya
 */

?>
<!-- wp:group {"className":"is-style-sheet","layout":{"type":"constrained","justifyContent":"left"}} -->
<div class="wp-block-group is-style-sheet"><!-- wp:heading -->
<h2 class="wp-block-heading"><?php echo esc_html__( 'Prices', 'barqiya' ); ?></h2>
<!-- /wp:heading -->

<!-- wp:table -->
<figure class="wp-block-table"><table class="has-fixed-layout"><tbody><tr><td><?php echo esc_html__( 'Small box', 'barqiya' ); ?></td><td><?php echo esc_html__( '12 pieces', 'barqiya' ); ?></td><td>180</td></tr><tr><td><?php echo esc_html__( 'Medium box', 'barqiya' ); ?></td><td><?php echo esc_html__( '24 pieces', 'barqiya' ); ?></td><td>340</td></tr><tr><td><?php echo esc_html__( 'Large box', 'barqiya' ); ?></td><td><?php echo esc_html__( '48 pieces', 'barqiya' ); ?></td><td>640</td></tr></tbody></table></figure>
<!-- /wp:table -->

<!-- wp:paragraph {"textColor":"soft","fontSize":"small"} -->
<p class="has-soft-color has-text-color has-small-font-size"><?php echo esc_html__( 'Prices include tax. Delivery in the city is free for orders of two boxes or more.', 'barqiya' ); ?></p>
<!-- /wp:paragraph --></div>
<!-- /wp:group -->
