import {
  CharacterActiveSkillTrigger,
  activeSkillUseFromParams,
  equipCount,
  getEnemies,
  getFriends,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { ActiveSkill } from 'core/skills/skill';

export class YongJinSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    const enemies = getEnemies(room, ai)
      .filter(enemy => equipCount(enemy) > 0)
      .sort((a, b) => equipCount(b) - equipCount(a));
    const recipients = [ai, ...getFriends(room, ai)];
    for (const from of enemies) {
      for (const to of recipients) {
        if (from.Id === to.Id) {
          continue;
        }
        try {
          if (
            skill.isAvailableTarget(ai.Id, room, from.Id, [], []) &&
            skill.isAvailableTarget(ai.Id, room, to.Id, [], [from.Id]) &&
            skill.targetFilter(room, ai, [from.Id, to.Id], [])
          ) {
            return activeSkillUseFromParams(ai, skill, { cardIds: [], toIds: [from.Id, to.Id] });
          }
        } catch {
          // try next pair
        }
      }
    }
    if (equipCount(ai) > 0) {
      for (const friend of getFriends(room, ai)) {
        try {
          if (
            skill.isAvailableTarget(ai.Id, room, ai.Id, [], []) &&
            skill.isAvailableTarget(ai.Id, room, friend.Id, [], [ai.Id]) &&
            skill.targetFilter(room, ai, [ai.Id, friend.Id], [])
          ) {
            return activeSkillUseFromParams(ai, skill, { cardIds: [], toIds: [ai.Id, friend.Id] });
          }
        } catch {
          // try next friend
        }
      }
    }
    return undefined;
  }
}
