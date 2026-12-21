import {
  CharacterActiveSkillTrigger,
  activeSkillUse,
  getCardName,
  getFriends,
  handCount,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { ActiveSkill } from 'core/skills/skill';

export class WuYuanSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    const friends = getFriends(room, ai).sort((a, b) => handCount(a) - handCount(b));
    return activeSkillUse(room, ai, skill, {
      targetMode: () => friends,
      minTargets: 1,
      maxTargets: 1,
      minCardCount: 1,
      maxCards: 1,
      cardFilter: cardId => getCardName(cardId) === 'slash',
    });
  }
}
