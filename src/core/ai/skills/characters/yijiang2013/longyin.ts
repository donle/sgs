import {
  CharacterTriggerSkillTrigger,
  handCount,
  isFriendly,
  triggerSkillUse,
} from 'core/ai/skills/characters/common/character_helpers';
import { Sanguosha } from 'core/game/engine';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class LongYinSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    const event = onEvent as { fromId?: string; cardId?: string | number } | undefined;
    if (!event?.fromId || !isFriendly(room, ai, event.fromId)) {
      return undefined;
    }
    let isRed = false;
    if (event.cardId !== undefined) {
      try {
        isRed = Sanguosha.getCardById(event.cardId).isRed();
      } catch {
        isRed = false;
      }
    }
    if (!isRed && event.fromId !== ai.Id && handCount(ai) <= 1) {
      return undefined;
    }
    return triggerSkillUse(room, ai, skill, {
      ignoreTargets: true,
      minCardCount: 1,
      maxCards: 1,
    });
  }
}
