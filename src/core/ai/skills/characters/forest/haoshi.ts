import {
  CharacterTriggerSkillTrigger,
  getFriends,
  handCount,
  triggerInvoke,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class HaoShiSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    const handCardsCount = handCount(ai);
    const friendsCount = getFriends(room, ai).length;
    if (handCardsCount <= 1 || (handCardsCount <= 3 && friendsCount > 0)) {
      return triggerInvoke(ai, skill);
    }
    return undefined;
  }
}
