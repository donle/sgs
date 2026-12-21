import {
  CharacterActiveSkillTrigger,
  activeSkillUse,
  getFriends,
  handCount,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { ActiveSkill } from 'core/skills/skill';

export class KuangBiSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    const friends = getFriends(room, ai)
      .filter(friend => friend.getPlayerCards().length > 0)
      .sort((a, b) => handCount(b) - handCount(a));
    if (friends.length === 0) {
      return undefined;
    }
    return activeSkillUse(room, ai, skill, {
      targetMode: () => friends,
      minTargets: 1,
      maxTargets: 1,
      ignoreCards: true,
    });
  }
}
