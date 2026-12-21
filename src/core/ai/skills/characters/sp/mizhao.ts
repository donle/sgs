import {
  CharacterActiveSkillTrigger,
  activeSkillUse,
  getFriends,
  handCount,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { ActiveSkill } from 'core/skills/skill';

export class MiZhaoSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    if (handCount(ai) === 0) {
      return undefined;
    }
    return activeSkillUse(room, ai, skill, {
      targetMode: () => getFriends(room, ai),
      minTargets: 1,
      maxTargets: 1,
      ignoreCards: true,
    });
  }
}
