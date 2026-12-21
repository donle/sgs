import {
  CharacterTriggerSkillTrigger,
  getFriends,
  handCount,
  triggerSkillUse,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class JieMingSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    const candidates = [ai, ...getFriends(room, ai)]
      .filter((player, index, array) => array.findIndex(p => p.Id === player.Id) === index)
      .sort((a, b) => {
        const aBonus = handCount(a) + 2 < a.MaxHp ? 0 : 1;
        const bBonus = handCount(b) + 2 < b.MaxHp ? 0 : 1;
        return aBonus - bBonus || handCount(a) - handCount(b);
      });
    return triggerSkillUse(room, ai, skill, {
      targetMode: () => candidates,
      minTargets: 1,
      maxTargets: 1,
      ignoreCards: true,
    });
  }
}
