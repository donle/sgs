import {
  CharacterActiveSkillTrigger,
  activeSkillUse,
  equipCount,
  getFriends,
  handCount,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { ActiveSkill } from 'core/skills/skill';

export class AnGuoSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    const alivePlayers = room.AlivePlayers;
    if (alivePlayers.length === 0) {
      return undefined;
    }
    const minHand = Math.min(...alivePlayers.map(handCount));
    const minHp = Math.min(...alivePlayers.map(player => player.Hp));
    const minEquip = Math.min(...alivePlayers.map(equipCount));
    const score = (player: Player) =>
      (handCount(player) === minHand ? 30 : 0) +
      (player.Hp === minHp ? 30 : 0) +
      (equipCount(player) === minEquip ? 20 : 0) -
      handCount(player);
    const friends = getFriends(room, ai).sort((a, b) => score(b) - score(a) || handCount(a) - handCount(b));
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
