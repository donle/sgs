import {
  CharacterTriggerSkillTrigger,
  getFriends,
  hasCardInJudgeArea,
  triggerSkillUse,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class SiShuSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    const hasProtection = (player: Player) => {
      try {
        return room.getFlag<boolean>(player.Id, skill.Name) === true;
      } catch {
        return false;
      }
    };
    const candidates = [ai, ...getFriends(room, ai)]
      .filter((player, index, array) => array.findIndex(p => p.Id === player.Id) === index)
      .filter(player => !hasProtection(player))
      .sort((a, b) => {
        const aJudge = hasCardInJudgeArea(a, 'lebusishu') ? 0 : 1;
        const bJudge = hasCardInJudgeArea(b, 'lebusishu') ? 0 : 1;
        return aJudge - bJudge;
      });
    if (candidates.length === 0) {
      return undefined;
    }
    return triggerSkillUse(room, ai, skill, {
      targetMode: () => candidates,
      minTargets: 1,
      maxTargets: 1,
      ignoreCards: true,
    });
  }
}
