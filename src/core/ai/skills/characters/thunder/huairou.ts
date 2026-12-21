import {
  CharacterActiveSkillTrigger,
  activeSkillUse,
  getHandCards,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { ActiveSkill } from 'core/skills/skill';

export class HuaiRouSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    return activeSkillUse(room, ai, skill, {
      ignoreTargets: true,
      minCardCount: 1,
      maxCards: 1,
      cardFilter: cardId => getHandCards(ai).includes(cardId),
    });
  }
}
