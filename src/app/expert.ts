// エキスパートモード (README): how far it is, and that it has opened
import { expertLeft, ssbu } from "./context.ts";
import { expertSeen } from "./state.ts";

export function expertNote(): string {
  const left = expertLeft();
  if (!left) {
    if (expertSeen()) return "";
    return `<div class="expert-note open"><p><b>エキスパートモード開放！</b></p><p>4択のお題・特訓・ランダム5問クイズに挑戦できます。</p></div>`;
  }
  return `<div class="expert-note">
    <p><b>エキスパートモード</b><span class="num">あと <strong>${left}</strong> 問</span></p>
    <i class="gauge" aria-hidden="true"><i style="width:${((ssbu.expertAt - left) / ssbu.expertAt) * 100}%"></i></i>
    <p class="small sub">○×で ${ssbu.expertAt} 問正解すると開放</p>
  </div>`;
}
