import type { useView } from "../hooks/useView";

export function ThemePill({ control }: { control: ReturnType<typeof useView> }) {
  return (
    <button role="switch" aria-checked={control.view.theme === "cmd"} className="theme" title="Text colors"
      onClick={control.toggle}>
      RDCC <i /> CMD
    </button>
  );
}

export function ZoomButtons({ control }: { control: ReturnType<typeof useView> }) {
  return (
    <>
      <button aria-label="Zoom out" title="Zoom out" onClick={() => control.zoom(-1)}>−</button>
      <button aria-label="Zoom in" title="Zoom in" onClick={() => control.zoom(1)}>+</button>
      <button aria-label="Reset zoom" title="Reset zoom" onClick={control.reset}>↺</button>
    </>
  );
}
