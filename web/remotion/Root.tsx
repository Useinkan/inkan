import { Composition } from "remotion";
import { Film, FILM, OgCard } from "./Film";

export function Root() {
  return (
    <>
      <Composition id="Film" component={Film} durationInFrames={FILM.frames} fps={FILM.fps} width={1920} height={1080} />
      <Composition id="OG" component={OgCard} durationInFrames={1} fps={30} width={1200} height={630} />
    </>
  );
}
