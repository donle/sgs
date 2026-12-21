import {
  CharacterTriggerSkillTrigger,
  getFriends,
  getWoundedAllies,
  handCount,
  triggerSkillUse,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class HuiTuoSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill) {
    let targets = getWoundedAllies(room, ai, true);
    if (targets.length === 0) {
      const friends = getFriends(room, ai).sort((a, b) => handCount(a) - handCount(b));
      targets = friends.length > 0 ? [friends[0]] : [ai];
    }
    if (targets.length === 0) {
      return undefined;
    }
    return triggerSkillUse(room, ai, skill, {
      targetMode: () => targets,
      minTargets: 1,
      maxTargets: 1,
      ignoreCards: true,
    });
  }
}
