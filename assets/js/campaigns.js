/**
 * The campaigns on the Work page, in order. The admin page (/admin) writes this file; you can also edit it by hand, as
 * long as the list below stays plain JSON ("quotes" around every name and text, no comma after the last one).
 *
 *   id       its own short name, never the same twice    title    big, under the photo
 *   line     small, under the title ("" = none)          name     its full name, for screen readers
 *   blurb    the sentence on the left ("" = none)        tags     what we did ([] = none)
 *   cover    the photo on the wall                       focus    which part of it to keep ("50% 50%" = the middle)
 *   photos   the other photos, when you open it          credits  one line per role; an @name links to Instagram
 *   film     only if there is one: src, small (a lighter copy for phones), poster (a picture of it), ratio (width / height)
 */
export const CAMPAIGNS = [];
