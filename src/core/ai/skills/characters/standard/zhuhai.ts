import {
  CharacterTriggerSkillTrigger,
  isEnemy,
  triggerInvoke,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class ZhuHaiSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    const playerId = (onEvent as { playerId?: string } | undefined)?.playerId;
    return playerId && isEnemy(room, ai, playerId) ? triggerInvoke(ai, skill) : undefined;
  }
}
