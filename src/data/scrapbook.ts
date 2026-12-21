import type { ImageMetadata } from 'astro';
import lakesideRock from '../assets/photos/lakeside-rock.jpg';
import ridgeRest from '../assets/photos/ridge-rest.jpg';
import trailRail from '../assets/photos/trail-rail.jpg';

export interface Photo {
  id: string;
  image: ImageMetadata;
  alt: string;
  /** A short caption on the frame. Describes only what the photo shows. */
  caption: string;
  /** The note on the back, in the owner's words. Without one, the photo doesn't flip. */
  story?: string;
  /** Which part of the photo stays in frame when it is cropped to the card. */
  focus?: string;
  /** Display order; the portrait comes first. */
  order: number;
  sample: boolean;
}

const photos: Photo[] = [
  {
    id: 'trail-rail',
    image: trailRail,
    alt: 'Othman smiling in sunglasses, sitting on a wooden rail beside a trail, with larch trees and a grey limestone peak behind him.',
    caption: 'On the trail',
    focus: '62% 60%',
    order: 1,
    sample: false,
  },
  {
    id: 'lakeside-rock',
    image: lakesideRock,
    alt: 'Othman sitting on a rock at the edge of a turquoise lake, with a red canoe on the water and mountains across the lake.',
    caption: 'By the lake',
    focus: '47% 50%',
    order: 2,
    sample: false,
  },
  {
    id: 'ridge-rest',
    image: ridgeRest,
    alt: 'Othman lying on a rocky ledge high above a forested valley, with a turquoise lake far below and clouds over distant ranges.',
    caption: 'A rest near the top',
    focus: '36% 70%',
    order: 3,
    sample: false,
  },
];

export const scrapbook = photos.toSorted((a, b) => a.order - b.order);
