import {
  CharacterActiveSkillTrigger,
  activeSkillUse,
  getOthers,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { ActiveSkill } from 'core/skills/skill';

export class JieFanSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    const reachable = getOthers(room, ai).filter(player => {
      try {
        return room.withinAttackDistance(player, ai);
      } catch {
        return false;
      }
    });
    if (reachable.length === 0) {
      return undefined;
    }
    return activeSkillUse(room, ai, skill, {
      targetMode: () => [ai],
      minTargets: 1,
      maxTargets: 1,
      ignoreCards: true,
    });
  }
}
