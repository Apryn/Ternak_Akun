import React from "react";
import { Composition } from "remotion";
import {
  MotionFormatExplainer,
  type MotionFormatExplainerProps,
} from "./MotionFormatExplainer.js";
import { StoryExplainer, type StoryExplainerProps } from "./StoryExplainer.js";
import { TikTokMotionGraphic, type TikTokMotionProps } from "./TikTokMotionGraphic.js";

const DEFAULT_PROPS: TikTokMotionProps = {
  title: "TERNAK AKUN STUDIO",
  hook: "Stop skip video ini sekarang!",
  points: [
    "Motion graphics halus 30fps berbasis React & Spring Physics.",
    "Kartu glassmorphism dinamis dengan highlight otomatis.",
    "Suara narasi AI Bahasa Indonesia natural.",
  ],
  cta: "Save & Follow untuk tips berikutnya!",
  brandLabel: "TERNAK AKUN · AAR GROUP",
};

const DEFAULT_EXPLAINER_PROPS: MotionFormatExplainerProps = {
  theme: "cosmic",
  accentColor: "#facc15",
  scenes: [],
  brandLabel: "TERNAK AKUN · AAR GROUP",
};

const DEFAULT_STORY_PROPS: StoryExplainerProps = {
  title: "Cerita Trader",
  episodeLabel: "EPISODE 01",
  beats: [],
};

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="StoryExplainer"
        component={StoryExplainer as unknown as React.FC<Record<string, unknown>>}
        durationInFrames={600}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={DEFAULT_STORY_PROPS as unknown as Record<string, unknown>}
      />
      <Composition
        id="MotionFormatExplainer"
        component={MotionFormatExplainer as unknown as React.FC<Record<string, unknown>>}
        durationInFrames={450}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={DEFAULT_EXPLAINER_PROPS as unknown as Record<string, unknown>}
      />
      <Composition
        id="TikTokMotionGraphic"
        component={TikTokMotionGraphic as unknown as React.FC<Record<string, unknown>>}
        durationInFrames={360}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={DEFAULT_PROPS as unknown as Record<string, unknown>}
      />
    </>
  );
};
