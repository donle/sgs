import {
  CharacterActiveSkillTrigger,
  activeSkillUse,
  getFriends,
  getOthers,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { ActiveSkill } from 'core/skills/skill';

export class XianZhouSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    const friends = getFriends(room, ai).sort((a, b) => {
      const countA = getOthers(room, a).filter(player => {
        try {
          return room.withinAttackDistance(a, player);
        } catch {
          return false;
        }
      }).length;
      const countB = getOthers(room, b).filter(player => {
        try {
          return room.withinAttackDistance(b, player);
        } catch {
          return false;
        }
      }).length;
      return countB - countA;
    });
    return activeSkillUse(room, ai, skill, {
      targetMode: () => friends,
      minTargets: 1,
      maxTargets: 1,
      ignoreCards: true,
    });
  }
}
