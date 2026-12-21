import {
  CharacterTriggerSkillTrigger,
  equipCount,
  isFriendly,
  triggerSkillUse,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import { PlayerCardsArea } from 'core/player/player_props';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class RenXinSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    const event = onEvent as { toId?: string } | undefined;
    if (!event?.toId || !isFriendly(room, ai, event.toId) || equipCount(ai) === 0) {
      return undefined;
    }
    return triggerSkillUse(room, ai, skill, {
      ignoreTargets: true,
      minCardCount: 1,
      maxCards: 1,
      cardFilter: cardId => ai.getCardIds(PlayerCardsArea.EquipArea).includes(cardId),
    });
  }
}
