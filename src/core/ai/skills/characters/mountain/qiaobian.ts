import {
  CharacterTriggerSkillTrigger,
  getEnemies,
  handCount,
  judgeCount,
  triggerSkillUse,
} from 'core/ai/skills/characters/common/character_helpers';
import { PlayerPhase } from 'core/game/stage_processor';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class QiaoBianSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    const event = onEvent as { to?: PlayerPhase; toPlayer?: string } | undefined;
    if (!event || event.toPlayer !== ai.Id || handCount(ai) === 0) {
      return undefined;
    }
    let shouldInvoke = false;
    if (event.to === PlayerPhase.DropCardStage) {
      try {
        shouldInvoke = handCount(ai) > ai.getMaxCardHold(room) + 1;
      } catch {
        shouldInvoke = handCount(ai) > ai.Hp + 1;
      }
    } else if (event.to === PlayerPhase.JudgeStage) {
      shouldInvoke = judgeCount(ai) > 0;
    } else if (event.to === PlayerPhase.DrawCardStage) {
      shouldInvoke = getEnemies(room, ai).filter(enemy => handCount(enemy) > 0).length >= 2;
    } else if (event.to === PlayerPhase.PlayCardStage) {
      shouldInvoke = !ai.getPlayerCards().some(cardId => {
        try {
          return ai.canUseCard(room, cardId);
        } catch {
          return false;
        }
      });
    }
    if (!shouldInvoke) {
      return undefined;
    }
    return triggerSkillUse(room, ai, skill, {
      ignoreTargets: true,
      minCardCount: 1,
      maxCards: 1,
    });
  }
}
