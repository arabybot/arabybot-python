<?php
/**
 * Title: Boxes at the head of a telegram
 * Slug: barqiya/hidden-fields
 * Inserter: no
 *
 * @package Barqiya
 */

?>
<!-- wp:group {"className":"barqiya-fields","layout":{"type":"default"}} -->
<div class="wp-block-group barqiya-fields"><!-- wp:group {"layout":{"type":"default"}} -->
<div class="wp-block-group"><!-- wp:paragraph -->
<p><?php echo esc_html__( 'From', 'barqiya' ); ?></p>
<!-- /wp:paragraph -->

<!-- wp:post-author-name {"isLink":true} /--></div>
<!-- /wp:group -->

<!-- wp:group {"layout":{"type":"default"}} -->
<div class="wp-block-group"><!-- wp:paragraph -->
<p><?php echo esc_html__( 'To', 'barqiya' ); ?></p>
<!-- /wp:paragraph -->

<!-- wp:paragraph -->
<p><?php echo esc_html__( 'All readers', 'barqiya' ); ?></p>
<!-- /wp:paragraph --></div>
<!-- /wp:group -->

<!-- wp:group {"layout":{"type":"default"}} -->
<div class="wp-block-group"><!-- wp:paragraph -->
<p><?php echo esc_html__( 'Sent', 'barqiya' ); ?></p>
<!-- /wp:paragraph -->

<!-- wp:post-date {"format":"j F Y"} /--></div>
<!-- /wp:group -->

<!-- wp:group {"layout":{"type":"default"}} -->
<div class="wp-block-group"><!-- wp:paragraph -->
<p><?php echo esc_html__( 'Length', 'barqiya' ); ?></p>
<!-- /wp:paragraph -->

<!-- wp:post-time-to-read {"displayAsRange":false,"displayMode":"words"} /--></div>
<!-- /wp:group --></div>
<!-- /wp:group -->
