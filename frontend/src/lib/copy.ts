/** Share captions. English plus optional Tanglish. Warm, short, never blaming. */
export function inviteMessages(nickname: string, link: string, flagsToNextLayer: number | null) {
  const nudge =
    flagsToNextLayer !== null
      ? ` ${flagsToNextLayer} more and the cake grows a new layer.`
      : "";
  return {
    english: `I think I did nothing in 2026. Tell me one win you saw in me? It stays sealed until 1 Jan.${nudge} ${link}`,
    tanglish: `2026-la naan onnum pannala nu thonuthu da. Nee paatha oru win-a flag-aa podu? 1 Jan varaikum sealed-a irukum.${nudge} ${link}`,
    nudge:
      flagsToNextLayer !== null
        ? `${nickname}'s cake needs ${flagsToNextLayer} more ${flagsToNextLayer === 1 ? "flag" : "flags"} for its next layer. Got a win you saw in me? ${link}`
        : `My cake is at its tallest. One more flag still makes my day: ${link}`,
  };
}

export function storyCaptions(link: string) {
  return {
    english: `I thought 2026 was small. My friends disagreed. ${link}`,
    tanglish: `2026 chinna year nu nenachen. En friends vera maathiri sollirukaanga. ${link}`,
  };
}

export const STARTERS = ["showed up when ", "made me laugh when ", "never gave up on "] as const;
