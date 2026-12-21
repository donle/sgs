import {
  CharacterActiveSkillTrigger,
  activeSkillUse,
  equipCount,
  getEnemies,
  getFriends,
  isFriendly,
} from 'core/ai/skills/characters/common/character_helpers';
import type { ClientEventFinder, GameEventIdentifiers, ServerEventFinder } from 'core/event/event';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { ActiveSkill } from 'core/skills/skill';

export class XianZhouSkillTrigger extends CharacterActiveSkillTrigger {
  private canReach(room: Room, from: Player, to: Player): boolean {
    if (from.Id === to.Id) {
      return false;
    }
    try {
      return room.withinAttackDistance(from, to);
    } catch {
      return false;
    }
  }

  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    const equipsNum = equipCount(ai);
    if (equipsNum === 0) {
      return undefined;
    }
    const enemies = new Set(getEnemies(room, ai).map(enemy => enemy.Id));
    const friends = getFriends(room, ai);
    const scoredFriends = friends
      .map(friend => {
        const reachable = room.getOtherPlayers(friend.Id).filter(player => this.canReach(room, friend, player));
        const enemyTargets = reachable.filter(player => enemies.has(player.Id));
        return { friend, enemyTargets };
      })
      .filter(entry => entry.enemyTargets.length > 0)
      .sort(
        (a, b) =>
          b.enemyTargets.length - a.enemyTargets.length ||
          Math.min(...a.enemyTargets.map(e => e.Hp)) - Math.min(...b.enemyTargets.map(e => e.Hp)),
      );
    if (scoredFriends.length > 0) {
      return activeSkillUse(room, ai, skill, {
        targetMode: () => scoredFriends.map(entry => entry.friend),
        minTargets: 1,
        maxTargets: 1,
        ignoreCards: true,
      });
    }
    if ((ai.Hp <= 2 || ai.LostHp >= equipsNum) && friends.length > 0) {
      return activeSkillUse(room, ai, skill, {
        targetMode: () => friends,
        minTargets: 1,
        maxTargets: 1,
        ignoreCards: true,
      });
    }
    return undefined;
  }

  onAskForChoosingPlayerEvent<T extends GameEventIdentifiers.AskForChoosingPlayerEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ): ClientEventFinder<T> | undefined {
    const chooser = room.getPlayerById(content.toId);
    const enemies = content.players
      .map(playerId => room.getPlayerById(playerId))
      .filter(player => !isFriendly(room, chooser, player))
      .sort((a, b) => a.Hp - b.Hp || b.getPlayerCards().length - a.getPlayerCards().length);
    const required = content.requiredAmount as number | number[] | undefined;
    const max = Array.isArray(required) ? required[1] ?? required[0] ?? 1 : typeof required === 'number' ? required : 1;
    const selectedPlayers = enemies.slice(0, Math.max(0, max)).map(player => player.Id);
    return {
      fromId: content.toId,
      selectedPlayers,
    } as ClientEventFinder<T>;
  }
}
