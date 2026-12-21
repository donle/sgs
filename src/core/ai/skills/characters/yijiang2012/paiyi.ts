import {
  CharacterActiveSkillTrigger,
  activeSkillUse,
  getEnemies,
  getFriends,
  handCount,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { ActiveSkill } from 'core/skills/skill';

export class PaiYiSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    const aiHand = handCount(ai);
    const enemies = getEnemies(room, ai)
      .filter(enemy => enemy.Hp <= 1 && handCount(enemy) + 2 > aiHand)
      .sort((a, b) => a.Hp - b.Hp || handCount(a) - handCount(b));
    const friends = getFriends(room, ai)
      .filter(friend => handCount(friend) + 2 <= aiHand)
      .sort((a, b) => handCount(a) - handCount(b));
    const targets: Player[] = [...enemies, ...friends, ai];
    return activeSkillUse(room, ai, skill, {
      targetMode: () => targets,
      minTargets: 1,
      maxTargets: 1,
      minCardCount: 1,
      maxCards: 1,
    });
  }
}
