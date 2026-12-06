import type { Artwork } from '../types';
import { assetUrl } from '../assetUrl';

/**
 * Artwork metadata. Only the title, artist and year supplied in the
 * project brief are used. No provenance, museum affiliation or other
 * facts are added here.
 *
 * The image is the exact file supplied by the researcher, unchanged
 * (690 x 1200 px PNG). To use a higher-resolution copy, replace the file
 * and update naturalWidth / naturalHeight. Region polygons are relative
 * (0..1), so they stay aligned as long as the new file has the same framing.
 */
export const ARTWORK: Artwork = {
  title: 'Hamse Damayanti',
  artist: 'Raja Ravi Varma',
  year: '1899',
  imageSrc: assetUrl('images/hamse-damayanti.png'),
  naturalWidth: 690,
  naturalHeight: 1200,
  altText:
    'Painting of a woman in a red sari leaning on a stone ledge beside a column, her hand at her cheek, looking towards a white swan standing on a pedestal.',
};

/**
 * Optional reflection question shown at the end of the session.
 * Source: proposed by the researcher (14 Oct 2026). Check against the
 * LOOK CLOSER deck; if the deck has a different question, flag it before replacing.
 */
export const REFLECTION_QUESTION = 'What do you think connects Damayanti and the Hamsa?'; // Hindi version in src/i18n.ts
