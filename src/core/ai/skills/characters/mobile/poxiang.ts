import {
  CharacterActiveSkillTrigger,
  activeSkillUse,
  getFriends,
  getHandCards,
  handCount,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { ActiveSkill } from 'core/skills/skill';

export class PoXiangSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    if (ai.Hp <= 1) {
      return undefined;
    }
    const friends = getFriends(room, ai).sort((a, b) => handCount(a) - handCount(b));
    return activeSkillUse(room, ai, skill, {
      targetMode: () => friends,
      minTargets: 1,
      maxTargets: 1,
      minCardCount: 1,
      maxCards: 1,
      cardFilter: cardId => getHandCards(ai).includes(cardId),
    });
  }
}
