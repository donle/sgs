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

export class SongCiSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    const candidates = [
      ...getEnemies(room, ai)
        .filter(enemy => handCount(enemy) > enemy.Hp)
        .sort((a, b) => handCount(b) - handCount(a)),
      ...getFriends(room, ai)
        .filter(friend => handCount(friend) <= friend.Hp)
        .sort((a, b) => handCount(a) - handCount(b)),
    ];
    if (candidates.length === 0) {
      return undefined;
    }
    return activeSkillUse(room, ai, skill, {
      targetMode: () => candidates,
      minTargets: 1,
      maxTargets: 1,
      ignoreCards: true,
    });
  }
}
