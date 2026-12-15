#pragma once

#include "CoreMinimal.h"
#include "Components/ActorComponent.h"
#include "GameFramework/Actor.h"
#include "TreeProgram.h"
#include "TreeGrove.generated.h"

UCLASS(ClassGroup=(TreeGen), meta=(BlueprintSpawnableComponent))
class TREEGROVE_API UTreeGroveLogic : public UActorComponent
{
    GENERATED_BODY()
public:
    UTreeGroveLogic();
    UPROPERTY(EditAnywhere, Category="TreeGen") TArray<TObjectPtr<AActor>> Parts;
    UPROPERTY(EditAnywhere, Category="TreeGen") TArray<int32> Slots;
    UPROPERTY(EditAnywhere, Category="TreeGen") TArray<int32> Detail;
    UPROPERTY(EditAnywhere, Category="TreeGen") TArray<FVector4> Thresholds;
    UPROPERTY(EditAnywhere, Category="TreeGen") TArray<int32> Programs;
    UPROPERTY(EditAnywhere, Category="TreeGen") TArray<double> Poses;
    UPROPERTY(EditAnywhere, Category="TreeGen") TArray<FString> Ids;
    UPROPERTY(EditAnywhere, Category="TreeGen") TArray<int32> TreeSlots;
    UPROPERTY(EditAnywhere, Category="TreeGen") TArray<int32> WindSlots;
    UPROPERTY(EditAnywhere, Category="TreeGen") TArray<FVector4> WindFields;
    UPROPERTY(EditAnywhere, Category="TreeGen") TObjectPtr<class UMaterialParameterCollection> GrassWind;
    UPROPERTY(EditAnywhere, Category="TreeGen") int32 ActiveLens = -1;
    UPROPERTY(EditAnywhere, Category="TreeGen") TObjectPtr<AActor> EditorView;
    UFUNCTION(BlueprintCallable, Category="TreeGen") void Advance(float Seconds);
    UFUNCTION(CallInEditor, BlueprintCallable, Category="TreeGen") void Place();
    virtual void BeginPlay() override;
    virtual void TickComponent(float Seconds, ELevelTick TickType, FActorComponentTickFunction* TickFunction) override;
private:
    FTreeProgram Game;
    TSet<int32> Trees;
    TArray<int32> CurrentLevels;
    void Sync(bool All);
};

UCLASS()
class TREEGROVE_API ATreeGroveDirector : public AActor
{
    GENERATED_BODY()
public:
    ATreeGroveDirector();
    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category="TreeGen") TObjectPtr<UTreeGroveLogic> Logic;
};
