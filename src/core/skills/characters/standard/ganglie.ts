import { GangLieSkillTrigger } from 'core/ai/skills/characters/standard/ganglie';
import { CardChoosingOptions } from 'core/cards/libs/card_props';
import { CardMoveReason, GameEventIdentifiers, ServerEventFinder } from 'core/event/event';
import { Sanguosha } from 'core/game/engine';
import { DamageType } from 'core/game/game_props';
import { AllStage, DamageEffectStage } from 'core/game/stage_processor';
import { Player } from 'core/player/player';
import { PlayerCardsArea } from 'core/player/player_props';
import { Room } from 'core/room/room';
import { AI, CommonSkill, TriggerSkill } from 'core/skills/skill';

@AI(GangLieSkillTrigger)
@CommonSkill({ name: 'ganglie', description: 'ganglie_description' })
export class GangLie extends TriggerSkill {
  public isTriggerable(event: ServerEventFinder<GameEventIdentifiers.DamageEvent>, stage?: AllStage) {
    return stage === DamageEffectStage.AfterDamagedEffect;
  }

  public canUse(room: Room, owner: Player, content: ServerEventFinder<GameEventIdentifiers.DamageEvent>) {
    return owner.Id === content.toId;
  }

  triggerableTimes(event: ServerEventFinder<GameEventIdentifiers.DamageEvent>) {
    return event.damage;
  }

  async onTrigger() {
    return true;
  }

  async onEffect(room: Room, skillUseEvent: ServerEventFinder<GameEventIdentifiers.SkillEffectEvent>) {
    const judge = await room.judge(skillUseEvent.fromId, undefined, this.Name);

    const { triggeredOnEvent } = skillUseEvent;
    const { fromId } = triggeredOnEvent as ServerEventFinder<GameEventIdentifiers.DamageEvent>;
    const damageFrom = fromId && room.getPlayerById(fromId);
    if (!damageFrom || damageFrom.Dead) {
      return false;
    }

    if (Sanguosha.getCardById(judge.judgeCardId).isBlack()) {
      if (damageFrom.getPlayerCards().length === 0) {
        return false;
      }

      const options: CardChoosingOptions = {
        [PlayerCardsArea.EquipArea]: damageFrom.getCardIds(PlayerCardsArea.EquipArea),
        [PlayerCardsArea.HandArea]: damageFrom.getCardIds(PlayerCardsArea.HandArea).length,
      };

      const chooseCardEvent = {
        fromId: skillUseEvent.fromId,
        toId: damageFrom.Id,
        options,
        triggeredBySkills: [this.Name],
      };

      const response = await room.askForChoosingPlayerCard(chooseCardEvent, chooseCardEvent.fromId, true, true);
      if (!response) {
        return false;
      }

      await room.dropCards(
        CardMoveReason.PassiveDrop,
        [response.selectedCard!],
        chooseCardEvent.toId,
        skillUseEvent.fromId,
        this.Name,
      );
    } else if (Sanguosha.getCardById(judge.judgeCardId).isRed()) {
      await room.damage({
        fromId: skillUseEvent.fromId,
        damage: 1,
        damageType: DamageType.Normal,
        toId: damageFrom.Id,
        triggeredBySkills: [this.Name],
      });
    }

    return true;
  }
}
