import { useConfiguratorStore } from "../store";

export const UI = () => {
  const screenshot = useConfiguratorStore((state) => state.screenshot);
  return (
    <main className="pointer-events-none fixed inset-0 z-10 select-none">
      <div className="pointer-events-auto absolute right-4 top-4 flex gap-2">
        <button
          onClick={() => screenshot()}
          className="rounded-lg bg-white/80 px-4 py-2 text-sm font-medium text-black shadow hover:bg-white"
        >
          截图
        </button>
      </div>
    </main>
  );
};
