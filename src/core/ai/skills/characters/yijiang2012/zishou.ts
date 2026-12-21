import {
  CharacterTriggerSkillTrigger,
  getEnemies,
  getHandCards,
  hasCardName,
  triggerInvoke,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class ZiShouSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    const handCards = getHandCards(ai);
    const canFinishEnemy =
      !ai.isInjured() &&
      getEnemies(room, ai).some(enemy => enemy.Hp <= 1) &&
      ['slash', 'duel', 'fire_attack', 'nanmanruqing', 'wanjianqifa'].some(name => hasCardName(handCards, name));
    if (canFinishEnemy) {
      return undefined;
    }
    return triggerInvoke(ai, skill);
  }
}
