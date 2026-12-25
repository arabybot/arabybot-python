<?php
/**
 * Title: End of a telegram
 * Slug: barqiya/hidden-end
 * Inserter: no
 *
 * @package Barqiya
 */

?>
<!-- wp:paragraph {"className":"is-style-end-mark"} -->
<p class="is-style-end-mark"><?php echo esc_html__( 'END', 'barqiya' ); ?></p>
<!-- /wp:paragraph -->

<!-- wp:group {"textColor":"soft","fontSize":"small","layout":{"type":"flex","flexWrap":"wrap"}} -->
<div class="wp-block-group has-soft-color has-text-color has-small-font-size"><!-- wp:paragraph -->
<p><?php echo esc_html__( 'Filed under:', 'barqiya' ); ?></p>
<!-- /wp:paragraph -->

<!-- wp:post-terms {"term":"category"} /-->

<!-- wp:post-terms {"term":"post_tag"} /--></div>
<!-- /wp:group -->

<!-- wp:group {"className":"barqiya-writer","layout":{"type":"flex","flexWrap":"nowrap"}} -->
<div class="wp-block-group barqiya-writer"><!-- wp:avatar {"size":64} /-->

<!-- wp:group {"style":{"spacing":{"blockGap":"0"}},"layout":{"type":"flex","orientation":"vertical"}} -->
<div class="wp-block-group"><!-- wp:post-author-name {"isLink":true,"style":{"typography":{"fontWeight":"600"}}} /-->

<!-- wp:post-author-biography {"fontSize":"small"} /--></div>
<!-- /wp:group --></div>
<!-- /wp:group -->
