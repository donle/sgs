import {
  CharacterTriggerSkillTrigger,
  getFriends,
  handCount,
  triggerSkillUse,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class XingXueSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    if (ai.Hp <= 0) {
      return undefined;
    }
    const candidates = [ai, ...getFriends(room, ai)].sort((a, b) => handCount(a) - handCount(b));
    return triggerSkillUse(room, ai, skill, {
      targetMode: () => candidates,
      minTargets: 1,
      maxTargets: ai.Hp,
      ignoreCards: true,
    });
  }
}

export class XingXueEXSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    const candidates = [ai, ...getFriends(room, ai)].sort((a, b) => handCount(a) - handCount(b));
    return triggerSkillUse(room, ai, skill, {
      targetMode: () => candidates,
      minTargets: 1,
      maxTargets: ai.MaxHp,
      ignoreCards: true,
    });
  }
}
