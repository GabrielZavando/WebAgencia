import { Module } from '@nestjs/common';
import { ArticlesController } from './articles.controller';
import { ArticlesService } from './articles.service';
import { ArticlesRepository } from './articles.repository';
import { FirebaseModule } from '../firebase/firebase.module';
// MediaRepository is exported by MediaModule and consumed by
// ArticlesService for cover_url resolution (design D4).
import { MediaModule } from '../media/media.module';

@Module({
  imports: [FirebaseModule, MediaModule],
  controllers: [ArticlesController],
  providers: [ArticlesService, ArticlesRepository],
  exports: [ArticlesService, ArticlesRepository],
})
export class ArticlesModule {}
