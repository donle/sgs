import { ClientTranslationModule } from 'core/translations/translation_module.client';
import { ImageLoader } from 'image_loader/image_loader';
import * as React from 'react';
import { CardCategoryDialog } from './card_category_dialog/card_category_dialog';
import { CardDisplayDialog } from './card_display_dialog/card_display_dialog';
import { CardSelectorDialog } from './card_selector_dialog/card_selector_dialog';
import { CharacterSelectorDialog } from './character_selector_dialog/character_selector_dialog';
import { GameOverDialog } from './game_over_dialog/game_over_dialog';
import { GuanXingDialog } from './guanxing_dialog/guanxing_dialog';
import { WuGuFengDengDialog } from './wugufengdeng_dialog/wugufengdeng_dialog';
import { RoomPresenter } from '../../room.presenter';
import { RoomConversationDescriptor, RoomDialogDescriptor, RoomDialogType } from '../../room_dialog_descriptor';
import { Conversation } from '../conversation/conversation';

export type RoomDialogRendererProps = {
  descriptor?: RoomDialogDescriptor;
  translator: ClientTranslationModule;
  imageLoader: ImageLoader;
  presenter: RoomPresenter;
};

export const RoomDialogRenderer: React.FC<RoomDialogRendererProps> = ({
  descriptor,
  translator,
  imageLoader,
  presenter,
}) => {
  if (!descriptor) {
    return null;
  }

  switch (descriptor.type) {
    case RoomDialogType.CardDisplay:
      return (
        <CardDisplayDialog
          translator={translator}
          imageLoader={imageLoader}
          cards={descriptor.cards}
          onConfirm={descriptor.onConfirm}
          from={descriptor.from}
        />
      );
    case RoomDialogType.CharacterSelector:
      return (
        <CharacterSelectorDialog
          translator={translator}
          imageLoader={imageLoader}
          characterIds={descriptor.characterIds}
          selectedCharacters={descriptor.selectedCharacters}
          onClick={descriptor.onClick}
        />
      );
    case RoomDialogType.CardSelector:
      return (
        <CardSelectorDialog
          translator={translator}
          imageLoader={imageLoader}
          options={descriptor.options}
          title={descriptor.title}
          isCharacterCard={descriptor.isCharacterCard}
          onClick={descriptor.onClick}
          isCardDisabled={descriptor.isCardDisabled}
        />
      );
    case RoomDialogType.CardCategory:
      return (
        <CardCategoryDialog
          translator={translator}
          imageLoader={imageLoader}
          cardNames={descriptor.cardNames}
          onClick={descriptor.onClick}
        />
      );
    case RoomDialogType.GuanXing:
      return (
        <GuanXingDialog
          translator={translator}
          imageLoader={imageLoader}
          presenter={presenter}
          cards={descriptor.cards}
          top={descriptor.top}
          topStackName={descriptor.topStackName}
          topMaxCard={descriptor.topMaxCard}
          topMinCard={descriptor.topMinCard}
          bottom={descriptor.bottom}
          bottomStackName={descriptor.bottomStackName}
          bottomMaxCard={descriptor.bottomMaxCard}
          bottomMinCard={descriptor.bottomMinCard}
          onConfirm={descriptor.onConfirm}
          movable={descriptor.movable}
          title={descriptor.title}
        />
      );
    case RoomDialogType.WuGuFengDeng:
      return (
        <WuGuFengDengDialog
          translator={translator}
          imageLoader={imageLoader}
          cards={descriptor.cards}
          selected={descriptor.selected}
          unselectable={descriptor.unselectable}
          highlight={descriptor.highlight}
          disabled={descriptor.disabled}
          onClick={descriptor.onClick}
        />
      );
    case RoomDialogType.GameOver:
      return (
        <GameOverDialog
          translator={translator}
          imageLoader={imageLoader}
          electron={descriptor.electron}
          gameMode={descriptor.gameMode}
          winners={descriptor.winners}
          losers={descriptor.losers}
          onBackingToWaitingRoom={descriptor.onBackingToWaitingRoom}
        />
      );
    default:
      return null;
  }
};

export const RoomConversationRenderer: React.FC<{
  descriptor?: RoomConversationDescriptor;
  translator: ClientTranslationModule;
}> = ({ descriptor, translator }) => {
  if (!descriptor) {
    return null;
  }
  return (
    <Conversation
      translator={translator}
      conversation={descriptor.conversation}
      optionsActionHanlder={descriptor.optionsActionHanlder}
      optionPrompt={descriptor.optionPrompt}
    />
  );
};
