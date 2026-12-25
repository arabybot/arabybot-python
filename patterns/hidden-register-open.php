<?php
/**
 * Title: The newest telegram open, then the list
 * Slug: barqiya/hidden-register-open
 * Inserter: no
 *
 * @package Barqiya
 */

?>
<!-- wp:query {"queryId":1,"query":{"perPage":10,"pages":0,"offset":0,"postType":"post","order":"desc","orderBy":"date","author":"","search":"","exclude":[],"sticky":"","inherit":true},"className":"barqiya-register is-open"} -->
<div class="wp-block-query barqiya-register is-open"><!-- wp:post-template -->
<!-- wp:group {"className":"barqiya-entry","layout":{"type":"default"}} -->
<div class="wp-block-group barqiya-entry"><!-- wp:pattern {"slug":"barqiya/hidden-fields"} /-->

<!-- wp:post-date {"format":"j M Y","className":"barqiya-when"} /-->

<!-- wp:group {"className":"barqiya-message","layout":{"type":"default"}} -->
<div class="wp-block-group barqiya-message"><!-- wp:post-title {"isLink":true} /-->

<!-- wp:post-excerpt {"excerptLength":26} /-->

<!-- wp:group {"className":"barqiya-about","layout":{"type":"flex","flexWrap":"wrap"}} -->
<div class="wp-block-group barqiya-about"><!-- wp:post-terms {"term":"category"} /-->

<!-- wp:post-time-to-read {"displayAsRange":false,"displayMode":"words"} /--></div>
<!-- /wp:group -->

<!-- wp:read-more {"content":"<?php echo esc_attr__( 'Open the telegram', 'barqiya' ); ?>"} /--></div>
<!-- /wp:group -->

<!-- wp:group {"className":"barqiya-side","layout":{"type":"default"}} -->
<div class="wp-block-group barqiya-side"><!-- wp:post-featured-image {"isLink":true,"aspectRatio":"5/4"} /-->

<!-- wp:pattern {"slug":"barqiya/hidden-stamp"} /--></div>
<!-- /wp:group --></div>
<!-- /wp:group -->
<!-- /wp:post-template -->

<!-- wp:query-pagination {"className":"barqiya-leaves","layout":{"type":"flex","justifyContent":"center"}} -->
<!-- wp:query-pagination-previous {"label":"<?php echo esc_attr__( 'Newer', 'barqiya' ); ?>"} /-->

<!-- wp:query-pagination-numbers /-->

<!-- wp:query-pagination-next {"label":"<?php echo esc_attr__( 'Older', 'barqiya' ); ?>"} /-->
<!-- /wp:query-pagination -->

<!-- wp:query-no-results -->
<!-- wp:paragraph -->
<p><?php echo esc_html__( 'No telegrams here yet.', 'barqiya' ); ?></p>
<!-- /wp:paragraph -->
<!-- /wp:query-no-results --></div>
<!-- /wp:query -->
