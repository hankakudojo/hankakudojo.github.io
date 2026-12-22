// エキスパートモード (README): that it has opened
import { openingFx } from "./celebrate.ts";
import { expertLeft } from "./context.ts";
import { expertCheered, expertSeen, setExpertCheered } from "./state.ts";

// Once, on the first screen that says it is open
export function cheerOpening(): void {
  if (expertCheered()) return;
  setExpertCheered();
  openingFx();
}

// Only once it is open: until then the belt says how far it is (belt.ts)
export function expertNote(): string {
  if (expertLeft() || expertSeen()) return "";
  return `<div class="expert-note open dark"><p><b>エキスパートモード開放！</b></p><p>4択のお題・特訓・ランダム5問クイズに挑戦できます。</p></div>`;
}
