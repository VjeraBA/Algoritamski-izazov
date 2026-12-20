import { Challenge, CommandBlock, ExecutionResult, HelpLevel } from '../types';
import {
  colLabel,
  DIRECTION_LABELS,
  formatProgramText,
  countCommandBlocks,
} from './engine';

export interface MentorResponse {
  text: string;
  source: 'ai' | 'local';
}

function buildFallbackHint(
  level: HelpLevel,
  challenge: Challenge,
  blocks: CommandBlock[],
  lastResult: ExecutionResult | null,
  grade: number
): string {
  const blockCount = countCommandBlocks(blocks);
  const tonePrefix =
    grade <= 5
      ? 'Super što provjeravaš korak po korak!'
      : 'Dobar pristup – analizirajmo tvoj algoritam kao pravi programer.';

  if (level === 'small') {
    if (blockCount === 0) {
      return `${tonePrefix} Robot kreće s polja ${colLabel(challenge.start.x)}${challenge.start.y + 1} i gleda prema ${DIRECTION_LABELS[challenge.startDirection]}. Koja bi prva naredba bila sigurna?`;
    }
    return `${tonePrefix} ${challenge.hints.small}`;
  }

  if (level === 'big') {
    if (challenge.level >= 2 && blockCount > challenge.optimalBlocks + 2) {
      return `${challenge.hints.big} Također pogledaj možeš li ponavljajuće naredbe staviti u petlju "Ponovi" kako bi smanjio/la broj blokova (optimalno je ${challenge.optimalBlocks}).`;
    }
    return `${challenge.hints.big}`;
  }

  // explain_error
  if (!lastResult || blockCount === 0) {
    return 'Prvo dodaj nekoliko naredbi i klikni "Pokreni" kako bismo zajedno vidjeli što robot točno radi.';
  }

  if (lastResult.finalOutcome === 'collision') {
    return `Dogodio se sudar s preprekom! Probaj pokretati "Korak po korak" i stani točno jedno polje prije prepreke. Zapitaj se: u kojem smjeru robot tada treba skrenuti da izbjegne zid?`;
  }

  if (lastResult.finalOutcome === 'out_of_bounds') {
    return `Robot je izašao izvan granica mreže kod polja ${colLabel(lastResult.finalPosition.x)}${lastResult.finalPosition.y + 1}. Provjeri broj koraka ili provjeri gleda li robot u pravom smjeru prije nego krene naprijed.`;
  }

  if (lastResult.finalOutcome === 'stopped_early') {
    return `Upotrijebio/la si naredbu "Zaustavi" prije nego što je robot stigao do cilja ${colLabel(challenge.goal.x)}${challenge.goal.y + 1}. Ako je unutar petlje, stavi je u uvjet "Ako (Robot je na cilju)".`;
  }

  if (lastResult.finalOutcome === 'max_steps') {
    return `Petlja se izvršavala previše puta. Provjeri broj ponavljanja ili uvjet unutar petlje kako bi robot stao čim dođe na cilj.`;
  }

  if (lastResult.finalOutcome === 'incomplete') {
    const dx = challenge.goal.x - lastResult.finalPosition.x;
    const dy = challenge.goal.y - lastResult.finalPosition.y;
    const hintParts: string[] = [];
    if (dx > 0) hintParts.push(`još ${dx} polja desno (istok)`);
    if (dx < 0) hintParts.push(`još ${Math.abs(dx)} polja lijevo (zapad)`);
    if (dy > 0) hintParts.push(`još ${dy} polja dolje (jug)`);
    if (dy < 0) hintParts.push(`još ${Math.abs(dy)} polja gore (sjever)`);
    return `Program je završio bez sudara na polju ${colLabel(lastResult.finalPosition.x)}${lastResult.finalPosition.y + 1}, ali cilj je ${hintParts.join(' i ')}. Što još treba dodati na kraj programa?`;
  }

  return 'Tvoj algoritam uspješno vodi robota do cilja! Možeš li ga skratiti tako da koristi još manje blokova?';
}

export async function askAlgoMentor(args: {
  level: HelpLevel;
  challenge: Challenge;
  blocks: CommandBlock[];
  lastResult: ExecutionResult | null;
  grade: number;
}): Promise<MentorResponse> {
  const { level, challenge, blocks, lastResult, grade } = args;

  if (typeof window !== 'undefined' && window.apirama?.ai?.chat) {
    const levelLabel =
      level === 'small'
        ? 'Mali trag (postavi jedno usmjeravajuće pitanje, vrlo kratko)'
        : level === 'big'
          ? 'Veći trag (konkretan savjet za sljedeći korak bez cijelog gotovog rješenja)'
          : 'Objasni mi pogrešku (objasni zašto je došlo do greške i kako učenik može sam provjeriti)';

    const programText = blocks.length > 0 ? formatProgramText(blocks) : '(prazan program)';
    const outcomeText = lastResult ? lastResult.finalMessage : 'Program još nije pokrenut.';

    const system = `Ti si AlgoMentor, strpljiv i poticajan mentor informatike za učenike u Hrvatskoj (${grade}. razred, dob 11–15).
UVIJEK odgovaraj isključivo na hrvatskom jeziku, jasno, toplo i prilagođeno dobi učenika.
NIKADA ne davaj cijelo gotovo rješenje odjednom – vodi učenika pitanjima i kratkim tragovima (najviše 2–3 rečenice).`;

    const prompt = `Razina pomoći: ${levelLabel}
Zadatak: ${challenge.title} (${challenge.goalText})
Mreža: ${challenge.cols}×${challenge.rows}
Start: ${colLabel(challenge.start.x)}${challenge.start.y + 1}, smjer: ${DIRECTION_LABELS[challenge.startDirection]}
Cilj: ${colLabel(challenge.goal.x)}${challenge.goal.y + 1}
Prepreke: ${challenge.obstacles.map((o) => `${colLabel(o.x)}${o.y + 1}`).join(', ') || 'nema'}
Optimalan broj naredbi: ${challenge.optimalBlocks}

Trenutni učenikov program:
${programText}

Rezultat zadnjeg pokretanja:
${outcomeText}`;

    try {
      const response = await window.apirama.ai.chat({ prompt, system });
      const text =
        typeof response === 'string'
          ? response.trim()
          : (response?.text || response?.message || response?.content || '').trim();
      if (text) {
        return { text, source: 'ai' };
      }
    } catch {
      // Fallback below
    }
  }

  return {
    text: buildFallbackHint(level, challenge, blocks, lastResult, grade),
    source: 'local',
  };
}
