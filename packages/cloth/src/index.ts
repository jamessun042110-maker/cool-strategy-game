/** The stitcher, the map and the motifs. Look at your work on bench/index.html with `npm run bench -w @holds/cloth`. */
export { aged, contrast, fade, grounds, isGround, isThread, palette, rulers, shade, type Ground, type Thread } from './palette.ts';
export { basting, chain, place, rows, satin, sew, stem, type Placement, type Role, type Roles, type Shape, type Stitch } from './sew.ts';
export { draw, felt, type Canvas2D } from './draw.ts';
export type { Outline, Point } from './path.ts';
export { markOf, marks, motif, motifs } from './motifs.ts';
export { drawCloth, drawHem, drawPicture, drawSeam, letters, pictureSize, pictureWidths, scene, width, type PictureHow } from './picture.ts';
export { dresses, figure, poses, type Looks } from './people.ts';
export { drawReign, unroll, type Unrolled } from './unroll.ts';
export { drawNightDoor, type NightDoor } from './night.ts';
export { drawField, type DrawnField, type FieldHow, type FieldSpot, type FieldView } from './field.ts';
export { drawBoard, drawCandle, drawDoor, drawGuest, type Doorway } from './hall.ts';
export { openMap, type Camera, type ClothMap, type Holes, type How } from './map.ts';
export { faded, sewing, type MapView, type Sewing } from './items.ts';
export { openCountry, type Country, type CountryView, type Frame, type Held, type Hold, type Ruler, type World } from './country.ts';
export { drawCamp, type CampKind, type CampOdd, type CampPlace, type CampSpot, type CampView } from './camp.ts';
export { CLOTH, type Box } from './lay.ts';
export type { Spot } from './spots.ts';
