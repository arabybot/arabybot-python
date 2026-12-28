#include <hb.h>
#include <stdio.h>
int main(int argc,char**argv){
 const char*text=argv[2]; hb_buffer_t*buf=hb_buffer_create(); hb_buffer_add_utf8(buf,text,-1,0,-1);
 hb_buffer_guess_segment_properties(buf);
 hb_blob_t*blob=hb_blob_create_from_file(argv[1]); hb_face_t*face=hb_face_create(blob,0); hb_font_t*font=hb_font_create(face);
 hb_shape(font,buf,NULL,0);
 unsigned n; hb_glyph_info_t*g=hb_buffer_get_glyph_infos(buf,&n); hb_glyph_position_t*p=hb_buffer_get_glyph_positions(buf,&n);
 printf("direction %s, from left to right:",hb_direction_to_string(hb_buffer_get_direction(buf)));
 for(unsigned i=0;i<n;i++){char nm[64];hb_font_get_glyph_name(font,g[i].codepoint,nm,64);printf(" %s@%u",nm,g[i].cluster);} printf("\n"); return 0;}
