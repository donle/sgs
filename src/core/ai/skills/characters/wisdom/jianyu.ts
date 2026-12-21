import {
  CharacterActiveSkillTrigger,
  activeSkillUse,
  getFriends,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { ActiveSkill } from 'core/skills/skill';

export class JianYuSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    const candidates = [ai, ...getFriends(room, ai)];
    if (candidates.length < 2) {
      return undefined;
    }
    return activeSkillUse(room, ai, skill, {
      targetMode: () => candidates,
      minTargets: 2,
      maxTargets: 2,
      ignoreCards: true,
    });
  }
}
