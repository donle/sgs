import {
  CharacterTriggerSkillTrigger,
  getEnemies,
  triggerSkillUse,
} from 'core/ai/skills/characters/common/character_helpers';
import { PlayerPhase } from 'core/game/stage_processor';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class ShenSuSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    const event = onEvent as { to?: number; toPlayer?: string } | undefined;
    if (!event || event.toPlayer !== ai.Id) {
      return undefined;
    }
    if (event.to === PlayerPhase.PlayCardStage) {
      if (ai.getPlayerCards().length === 0) {
        return undefined;
      }
    } else if (event.to !== PlayerPhase.JudgeStage && event.to !== PlayerPhase.DropCardStage) {
      return undefined;
    }
    return triggerSkillUse(room, ai, skill, {
      targetMode: () => getEnemies(room, ai).sort((a, b) => a.Hp - b.Hp),
      minTargets: 1,
      maxTargets: 1,
      maxCards: 1,
    });
  }
}
