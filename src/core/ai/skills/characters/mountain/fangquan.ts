import {
  CharacterTriggerSkillTrigger,
  getFriends,
  getHandCards,
  triggerInvoke,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class FangQuanSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    const friends = getFriends(room, ai);
    if (friends.length === 0 || getHandCards(ai).length === 0) {
      return undefined;
    }
    const canPlaySomething = ai.getPlayerCards().some(cardId => {
      try {
        return ai.canUseCard(room, cardId);
      } catch {
        return false;
      }
    });
    if (!canPlaySomething) {
      return triggerInvoke(ai, skill);
    }
    return undefined;
  }
}
