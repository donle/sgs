import {
  CharacterActiveSkillTrigger,
  activeSkillUse,
  getFriends,
  getHandCards,
  handCount,
  hasCardName,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { ActiveSkill } from 'core/skills/skill';

export class MingJianSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    const handCards = getHandCards(ai);
    if (handCards.length === 0 || handCards.length > 2) {
      return undefined;
    }
    if (
      ai.Hp <= 1 &&
      (hasCardName(handCards, 'peach') || hasCardName(handCards, 'jink') || hasCardName(handCards, 'alcohol'))
    ) {
      return undefined;
    }
    const friends = getFriends(room, ai).sort((a, b) => handCount(a) - handCount(b));
    return activeSkillUse(room, ai, skill, {
      targetMode: () => friends,
      minTargets: 1,
      maxTargets: 1,
      ignoreCards: true,
    });
  }
}
