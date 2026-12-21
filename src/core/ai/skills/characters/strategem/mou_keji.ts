import { CharacterActiveSkillTrigger, activeSkillUse } from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { ActiveSkill } from 'core/skills/skill';

export class MouKeJiSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    const used = room.getFlag<number[]>(ai.Id, skill.Name) || [];
    const isFirst = used.length === 0;
    if (ai.Hp <= 1 && !isFirst && used[0] === 0) {
      return undefined;
    }
    let minCardCount = 0;
    if (ai.Hp <= 1 && isFirst) {
      minCardCount = 1;
    } else if (!isFirst && used[0] === 1) {
      minCardCount = 1;
    }
    return activeSkillUse(room, ai, skill, {
      ignoreTargets: true,
      minCardCount,
      maxCards: 1,
    });
  }
}
