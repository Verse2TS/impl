# Conformance report

This report shows the transpiler's coverage of the Verse conformance
fixtures under `reference/verse-book/Tests/`. The sweep tool
generates this file. Do not edit it by hand.

Generated at: 2026-08-03T06:39:59.521Z

## Summary

The sweep runs each fixture through the full pipeline: lex, parse,
analyze, emit, and run. A fixture that fails at an early stage does
not reach the later stages.

| Class | Count | Percentage |
| --- | --- | --- |
| PASS | 83 | 14.0% |
| FAIL_RUN | 5 | 0.8% |
| FAIL_ANALYZE | 51 | 8.6% |
| FAIL_PARSE | 79 | 13.3% |
| FAIL_LEX | 0 | 0.0% |
| PASS_EXPECT | 306 | 51.5% |
| FAIL_EXPECT | 14 | 2.4% |
| SKIP_PLATFORM | 55 | 9.3% |
| SKIP_DSL | 1 | 0.2% |
| **Total** | **594** | **100.0%** |

Class meanings:

- **PASS**: the program ran and every `assert` held.
- **FAIL_RUN**: the program ran, but an `assert` failed, an error
  was thrown, or the run exceeded 5 seconds.
- **FAIL_ANALYZE**: semantic analysis reported a diagnostic.
- **FAIL_PARSE**: the parser could not build an AST from the source.
- **FAIL_LEX**: the lexer could not tokenize the source.
- **PASS_EXPECT**: the fixture uses an error-expectation macro
  (`assert_semantic_error`, `assert_syntax_error`, or
  `assert_ir_error`), and our pipeline reported an error somewhere
  (parse or analyze). This is a crude approximation. It does not
  check that the error matches Epic's expected error code.
- **FAIL_EXPECT**: the fixture uses an error-expectation macro, but
  our pipeline transpiled the file with no error. This is a gap:
  either we do not detect the intended error, or the macro wraps
  code that our checks do not yet cover.
- **SKIP_PLATFORM**: the fixture imports a platform test-utility
  module, such as `/Verse.org/Tests/VerseTestScriptCmd`, and fails
  because it needs a name from that module, such as `CoroUtils`.
  This gap comes from an out-of-scope platform module, not from the
  transpiler.
- **SKIP_DSL**: the fixture uses `vpackage(...)` or `vmodule(...)`,
  Epic's internal package/module build simulation DSL. This gap
  comes from an out-of-scope build DSL, not from the transpiler.

## Top error groups

This table groups failures by a normalized first line of the error
message. Line and column numbers are stripped, so that the same gap
in different files groups together. The table shows the top 20
groups by count.

| Count | Error group | Example file |
| --- | --- | --- |
| 9 | SKIP_PLATFORM: verse-typescript: undefined-identifier: "CoroUtils" is not defined. (line N, column N) | Bugs/2020-06-18-RushReturnValForImmediateCoros.versetest |
| 6 | SKIP_PLATFORM: verse-typescript: undefined-identifier: "event" is not defined. (line N, column N) | Bugs/FORT-1088027-UseOfNullInitializedDynamicallyTypedValue.versetest |
| 5 | SKIP_PLATFORM: verse-typescript: undefined-identifier: "TestUtils" is not defined. (line N, column N) | Bugs/2020-06-18-DefaultClassValues.versetest |
| 5 | FAIL_RUN: SWEEP_RUN_ERROR: assert failed at line N | Bugs/SOL-2270-ExtensionalFloats.versetest |
| 5 | SKIP_PLATFORM: verse-typescript: undefined-identifier: "vpackage" is not defined. (line N, column N) | CanCallerAccessEpicInternal/Async.versetest |
| 5 | SKIP_PLATFORM: verse-typescript: undefined-identifier: "serializable_class" is not defined. (line N, column N) | Serialization/Array.versetest |
| 4 | SKIP_PLATFORM: verse-typescript: undefined-identifier: "ToString" is not defined. (line N, column N) | Intrinsics/CharToString.versetest |
| 3 | FAIL_PARSE: expected a type, found "(" | AssetUsage/IncrementalAssetUsage.versetest |
| 3 | FAIL_PARSE: expected ")" to close the argument list, found ":" | AutoQualification.versetest |
| 3 | FAIL_PARSE: expected ":" or "{" to start an enum body | Bugs/FORT-1006008-ResolveAmbiguityAwayFromInternalAPI.versetest |
| 3 | SKIP_PLATFORM: verse-typescript: undefined-identifier: "DebugStackTrace" is not defined. (line N, column N) | DebugStackTrace/FrameOrder.versetest |
| 3 | FAIL_PARSE: expected ")" to close a for header, found ":" | Math/Math.versetest |
| 3 | SKIP_PLATFORM: verse-typescript: undefined-identifier: "DoubleMax" is not defined. (line N, column N) | Operators/BinaryAddFloat.versetest |
| 2 | FAIL_PARSE: expected ")" to close an if condition, found ";" | ArrayAppend.versetest |
| 2 | FAIL_ANALYZE: emit: expression kind "ClassDecl" is not supported | Bugs/2020-04-21-DataMemberAttributeUseAfterFree.versetest |
| 2 | FAIL_PARSE: inconsistent indentation inside a block | Bugs/2020-04-24-ArrayConcatIntoItself.versetest |
| 2 | FAIL_ANALYZE: verse-typescript: undefined-identifier: "assert_valid_syntax" is not defined. (line N, column N) | Bugs/2020-07-31-UnaryTypeSpecOnLeftHandSideOfEquals.versetest |
| 2 | FAIL_ANALYZE: emit: indexing requires exactly one argument | Bugs/2020-09-01-EmitReturnAssert.versetest |
| 2 | FAIL_PARSE: expected "=" after a typed definition's type, found "where" | Bugs/2023-02-08-MapMemoryLeak.versetest |
| 2 | FAIL_PARSE: expected "=" after a typed definition's type, found ")" | Bugs/FORT-722788-LookupBindingDataOfFunctionInModulePart.versetest |

## Per-file results

<details>
<summary>Expand to see every fixture and its result</summary>

| File | Class | Error |
| --- | --- | --- |
| Any.versetest | PASS_EXPECT | inconsistent indentation inside a block |
| ArchetypeAccessSpecifiers.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 15, column 1) |
| Archetypes.versetest | PASS_EXPECT | expected "}" to close an archetype instantiation, found ";" |
| Array.versetest | PASS_EXPECT | expected "}" to close a member body, found ";" |
| ArrayAppend.versetest | FAIL_PARSE | expected ")" to close an if condition, found ";" |
| AssetUsage/IncrementalAssetUsage.versetest | FAIL_PARSE | expected a type, found "(" |
| AssignmentSequencing.versetest | PASS |  |
| Attributes/abstract.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 4, column 1) |
| Attributes/AccessLevelInheritance.versetest | PASS_EXPECT | expected "}" to close an archetype instantiation, found "Newline" |
| Attributes/AccessSpecifiersDisallowedOnLocalVars.versetest | PASS_EXPECT | expected an identifier, found "BlockEnd" |
| Attributes/allocates.versetest | PASS_EXPECT | expected ":" after "module", found "{" |
| Attributes/Attributes.versetest | PASS_EXPECT | expected "{" after "option", found "X" |
| Attributes/available.versetest | PASS_EXPECT | inconsistent indentation inside a block |
| Attributes/concrete.versetest | PASS_EXPECT | expected an identifier, found "BlockEnd" |
| Attributes/CustomAttributes.versetest | FAIL_EXPECT |  |
| Attributes/CustomClassVarAccessors.versetest | PASS_EXPECT | expected "}" to close an archetype instantiation, found "b" |
| Attributes/DeepMutabilityForCustomClassVarAccessors.versetest | FAIL_PARSE | unexpected keyword "case" |
| Attributes/deprecated.versetest | PASS_EXPECT | inconsistent indentation inside a block |
| Attributes/experimental.versetest | PASS_EXPECT | expected ":" after a field name, found "ExperimentalMethod" |
| Attributes/export_metadata.versetest | PASS_EXPECT | inconsistent indentation inside a block |
| Attributes/final.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 4, column 1) |
| Attributes/FinalSuperAttribute.versetest | PASS_EXPECT | expected ":" after "module", found "{" |
| Attributes/Internal.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "vmodule" is not defined. (line 5, column 5) |
| Attributes/intrinsic.versetest | PASS_EXPECT | expected ")" to close the argument list, found ":" |
| Attributes/InvalidAttributeLocations.versetest | PASS_EXPECT | expected "{" after "array", found "<" |
| Attributes/native.versetest | PASS_EXPECT | expected ":" after a field name, found ":=" |
| Attributes/override.versetest | PASS_EXPECT | verse-typescript: duplicate-definition: "Method" is already defined in this scope. (line 10, column 9) |
| Attributes/scoped.versetest | PASS_EXPECT | expected an identifier, found "BlockEnd" |
| Attributes/unique.versetest | PASS_EXPECT | expected an identifier, found "BlockEnd" |
| AutoQualification.versetest | FAIL_PARSE | expected ")" to close the argument list, found ":" |
| await-regalloc-transactional-unification-variables.versetest | FAIL_PARSE | expected ":" after "then", found "{" |
| await.versetest | PASS_EXPECT | expected ":" after the concurrency keyword, found "{" |
| BigArray.versetest | PASS |  |
| Bugs/2020-04-16-ForLoopIteratorVarScoping.versetest | PASS |  |
| Bugs/2020-04-21-CallMethodOnOptionalMember.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 3, column 1) |
| Bugs/2020-04-21-DataMemberAttributeUseAfterFree.versetest | FAIL_ANALYZE | emit: expression kind "ClassDecl" is not supported |
| Bugs/2020-04-21-PassOptionalMemberAsNonOptional.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 3, column 1) |
| Bugs/2020-04-22-ThreeDuplicateDefinitions.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 5, column 1) |
| Bugs/2020-04-24-ArrayConcatIntoItself.versetest | FAIL_PARSE | inconsistent indentation inside a block |
| Bugs/2020-04-24-AssignForIf.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 13, column 1) |
| Bugs/2020-04-24-AssignmentOfVariableCrash.versetest | PASS_EXPECT | inconsistent indentation inside a block |
| Bugs/2020-04-27-IndexOpPostfixedToMethodCall.versetest | PASS |  |
| Bugs/2020-04-27-NotAssigningReturnedArray.versetest | PASS |  |
| Bugs/2020-04-28-CompareEnumMemberToNonMember.versetest | FAIL_ANALYZE | verse-typescript: undefined-identifier: "e" is not defined. (line 7, column 39) |
| Bugs/2020-04-29-LoopLocalCompositionSize.versetest | FAIL_ANALYZE | verse-typescript: undefined-identifier: "cees" is not defined. (line 12, column 17) |
| Bugs/2020-05-11-InferredTypeMisinterpretedAsEnumContext.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 3, column 1) |
| Bugs/2020-06-10-CallCoroWithinStdMethod.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 3, column 1) |
| Bugs/2020-06-18-DefaultClassValues.versetest | SKIP_PLATFORM | verse-typescript: undefined-identifier: "TestUtils" is not defined. (line 12, column 5) |
| Bugs/2020-06-18-DefaultObjectValues.versetest | PASS |  |
| Bugs/2020-06-18-RushReturnValForImmediateCoros.versetest | SKIP_PLATFORM | verse-typescript: undefined-identifier: "CoroUtils" is not defined. (line 16, column 5) |
| Bugs/2020-06-22-CoroutineInClassImplementingInterface.versetest | SKIP_PLATFORM | verse-typescript: undefined-identifier: "CoroUtils" is not defined. (line 8, column 9) |
| Bugs/2020-07-31-UnaryTypeSpecOnLeftHandSideOfEquals.versetest | FAIL_ANALYZE | verse-typescript: undefined-identifier: "assert_valid_syntax" is not defined. (line 3, column 1) |
| Bugs/2020-08-03-EmptyFile.versetest | PASS |  |
| Bugs/2020-08-05-NoMethodBody.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 3, column 1) |
| Bugs/2020-08-05-UnusedArchetypeUseAfterFree.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 3, column 1) |
| Bugs/2020-08-11-TypeSpecVsComparePrecedence.versetest | PASS_EXPECT | inconsistent indentation inside a member body |
| Bugs/2020-09-01-EmitReturnAssert.versetest | FAIL_ANALYZE | emit: indexing requires exactly one argument |
| Bugs/2020-10-26-DefineLocalWithMutatingAssignment.versetest | PASS_EXPECT | expected an assignment operator in a set expression |
| Bugs/2021-03-23-CoroutineOverrideParameterNameMismatch.versetest | PASS |  |
| Bugs/2021-03-23-InterfaceDefaultCoroutineImplementation.versetest | FAIL_ANALYZE | verse-typescript: undefined-identifier: "CoroUtils" is not defined. (line 14, column 56) |
| Bugs/2021-04-26-DisjointTypesAllowedInComparisonAndPointerDeref.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 5, column 1) |
| Bugs/2021-07-20-InvalidAttributesIgnoredOnDefinitionLHS.versetest | FAIL_EXPECT |  |
| Bugs/2021-08-18-DisjointResultInNestedIf.versetest | PASS |  |
| Bugs/2021-08-23-struct_in_struct_sol-1986.versetest | PASS |  |
| Bugs/2021-08-26-UsingFunctionAsTypeInItsOwnDefinition.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 6, column 1) |
| Bugs/2021-08-31-ConcatenatingArraysOfStrings.versetest | PASS |  |
| Bugs/2021-09-03-ConcatEqualsAssertionFailure.versetest | PASS |  |
| Bugs/2021-09-03-OptionalTupleAssertionFailure.versetest | FAIL_PARSE | expected "}" to close an option literal, found "," |
| Bugs/2021-09-03-UniquePointerInitializerTypeErrorAssertionFailure.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 3, column 1) |
| Bugs/2021-10-05-AttributeNames.versetest | FAIL_ANALYZE | verse-typescript: undefined-identifier: "assert_valid_syntax" is not defined. (line 3, column 1) |
| Bugs/2022-01-18-TupleCorruption.versetest | FAIL_ANALYZE | verse-typescript: undefined-identifier: "MultiResultTupleNested" is not defined. (line 15, column 51) |
| Bugs/2022-02-24-AssignmentToUnknownIdentifierAssert.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 5, column 1) |
| Bugs/2022-05-09-InfiniteParserLoop.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_syntax_error" is not defined. (line 3, column 1) |
| Bugs/2022-09-19-PackageScopesSetIncorrectly.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 4, column 1) |
| Bugs/2022-10-25-EmptyStringAsMapKeyAssert.versetest | PASS |  |
| Bugs/2022-11-16-CommentSigIndent.versetest | PASS |  |
| Bugs/2022-11-30-ParserFuzzingBugs.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_syntax_error" is not defined. (line 4, column 1) |
| Bugs/2022-12-08-LocalParametricFunction.versetest | PASS_EXPECT | expected ")" to close an if condition, found ";" |
| Bugs/2023-01-17-CharLiteralAsOperand.versetest | PASS |  |
| Bugs/2023-01-17-ClassWithAttributeOnRhsOfInvalidDefinition.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 4, column 1) |
| Bugs/2023-01-17-ForAsType.versetest | PASS_EXPECT | expected a type, found "for" |
| Bugs/2023-01-17-FunctionReturnTypeReferencesSelf.versetest | PASS_EXPECT | unexpected token "<" |
| Bugs/2023-01-17-PointerDereferenceInType.versetest | PASS_EXPECT | unexpected token ":" |
| Bugs/2023-01-18-ArchetypeFieldNameIsNotIdentifier.versetest | PASS_EXPECT | expected "}" to close an archetype instantiation, found ";" |
| Bugs/2023-01-18-ClosedWorldFunctionBodyReferencesItself.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 3, column 1) |
| Bugs/2023-01-18-DeeplyNestedPrefixColon.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_syntax_error" is not defined. (line 3, column 1) |
| Bugs/2023-01-18-DefinitionAsMacroName.versetest | PASS_EXPECT | expected a type, found "(" |
| Bugs/2023-01-18-FunctionParameterWithoutDomain.versetest | PASS_EXPECT | expected ":" after a type-parameter name, found ":=" |
| Bugs/2023-01-18-VarTypeReferencesItself.versetest | PASS_EXPECT | expected "=" in a var declaration, found "<" |
| Bugs/2023-01-19-AmbiguousCallToOverloadedFunctionInReturnType.versetest | PASS_EXPECT | inconsistent indentation inside a block |
| Bugs/2023-01-19-ControlKeywordAsPrefixOrPostfixOperand.versetest | PASS_EXPECT | unexpected token "^" |
| Bugs/2023-01-19-FunctionDefinitionInFunctionReturnType.versetest | PASS_EXPECT | inconsistent indentation inside a block |
| Bugs/2023-02-02-CommentBeforeInfixMultiplicationOperator.versetest | FAIL_ANALYZE | verse-typescript: undefined-identifier: "c" is not defined. (line 31, column 22) |
| Bugs/2023-02-03-ClauseContainingOnlyComment.versetest | FAIL_PARSE | unexpected token "EOF" |
| Bugs/2023-02-03-DataDefinitionAsSubexpressionOfErroneousInvocation.versetest | PASS_EXPECT | expected ")" to close the argument list, found ":" |
| Bugs/2023-02-03-ExponentialTimeRecursionCheck.versetest | PASS_EXPECT | inconsistent indentation inside a block |
| Bugs/2023-02-03-PrintingCyclicFlowTypeForError.versetest | PASS_EXPECT | expected ":" after a type-parameter name, found "(" |
| Bugs/2023-02-07-InvalidClassInstantiationClauseContainingDataDefinition.versetest | PASS_EXPECT | expected an identifier, found "(" |
| Bugs/2023-02-07-UnusedMapCoercion.versetest | PASS |  |
| Bugs/2023-02-08-MapMemoryLeak.versetest | FAIL_PARSE | expected "=" after a typed definition's type, found "where" |
| Bugs/2023-02-20-UseAfterFreeWhenCoercingNestedStructsToDynamicallyTypedValue.versetest | PASS |  |
| Bugs/2023-02-22-NullDereferenceInResolveIdentifier.versetest | PASS_EXPECT | expected "=" after a typed definition's type, found ";" |
| Bugs/2023-03-24-OverloadedFunctionMustBeInvoked.versetest | PASS_EXPECT | inconsistent indentation inside a block |
| Bugs/2023-04-28-IncorrectNameMangling.versetest | FAIL_PARSE | expected "=" after a typed definition's type, found "," |
| Bugs/2024-12-02-VerseVMPropertyGeneratorGetOrCreateTupleTypeCrash.versetest | PASS |  |
| Bugs/2026-01-26-FindFirstAsyncSubExprMissingOverrides.versetest | FAIL_PARSE | expected a type, found "false" |
| Bugs/ArrayClassOf.versetest | FAIL_PARSE | expected a type, found "(" |
| Bugs/ArrayOrFailureResult.versetest | PASS |  |
| Bugs/AssignmentToWhile.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 3, column 1) |
| Bugs/AttributeOnSameLineAsDefinition.versetest | PASS |  |
| Bugs/BlockWithAssignmentShouldNotCrash.versetest | PASS |  |
| Bugs/BPVMOnly/AsyncContextCancellation.versetest | SKIP_PLATFORM | verse-typescript: undefined-identifier: "CoroUtils" is not defined. (line 65, column 38) |
| Bugs/BPVMOnly/CancelledArmDefers.versetest | SKIP_PLATFORM | verse-typescript: undefined-identifier: "CoroUtils" is not defined. (line 16, column 38) |
| Bugs/BPVMOnly/NestedUpdateStateCorruption.versetest | SKIP_PLATFORM | verse-typescript: undefined-identifier: "CoroUtils" is not defined. (line 56, column 38) |
| Bugs/BPVMOnly/RaceCompletionTiming.versetest | SKIP_PLATFORM | verse-typescript: undefined-identifier: "CoroUtils" is not defined. (line 18, column 38) |
| Bugs/Braces.versetest | FAIL_ANALYZE | verse-typescript: undefined-identifier: "assert_valid" is not defined. (line 8, column 1) |
| Bugs/ClassDeclarationPostAttr.versetest | PASS |  |
| Bugs/FORT-1006008-ResolveAmbiguityAwayFromInternalAPI.versetest | FAIL_PARSE | expected ":" or "{" to start an enum body |
| Bugs/FORT-1017224-ReadsEffectAllowedInComputesClassOrInterfaceDefaultExpressions.versetest | PASS_EXPECT | expected "}" to close an archetype instantiation, found ";" |
| Bugs/FORT-1033995-ReinstancingCrashInForEachSubobject.versetest | FAIL_PARSE | expected "}" to close an option literal, found ";" |
| Bugs/FORT-1042316-GetInstancedSubobjectOverwritesASubobjectWithItself.versetest | FAIL_ANALYZE | verse-typescript: undefined-identifier: "X" is not defined. (line 7, column 38) |
| Bugs/FORT-1054384-Void-Any-Meet.versetest | FAIL_PARSE | expected ")" to close a parameter list, found "{" |
| Bugs/FORT-1059276.versetest | PASS_EXPECT | expected ")" to close a for header, found ":" |
| Bugs/FORT-1088027-UseOfNullInitializedDynamicallyTypedValue.versetest | SKIP_PLATFORM | verse-typescript: undefined-identifier: "event" is not defined. (line 38, column 17) |
| Bugs/FORT-555213-DontSignedInt32OverflowInArrayBytes.versetest | FAIL_ANALYZE | verse-typescript: undefined-identifier: "assert_success_or_runtime_error" is not defined. (line 15, column 1) |
| Bugs/FORT-555217-VeryLongIdentifier.versetest | PASS_EXPECT | expected ":" after a field name, found "Newline" |
| Bugs/FORT-559416-AddExtensionMethodsToForgotUsingMessage.versetest | PASS_EXPECT | expected an identifier, found "BlockEnd" |
| Bugs/FORT-571286-CrashMisinterpretingUObjectPointerAsDynamicallyTypedValue.versetest | PASS_EXPECT | expected "}" to close an archetype instantiation, found "assert" |
| Bugs/FORT-574089-SucceedsConstructorFallibleArgument.versetest | PASS |  |
| Bugs/FORT-581999-ErrorNodeInIrGenerator.versetest | PASS_EXPECT | expected a type, found "-" |
| Bugs/FORT-582128-PathLiteralAsValue.versetest | PASS_EXPECT | unexpected keyword "using" |
| Bugs/FORT-582129-VariableTypeReferencesVariableName.versetest | PASS_EXPECT | expected a type, found "(" |
| Bugs/FORT-582630-BranchResult.versetest | PASS_EXPECT | expected a type, found "true" |
| Bugs/FORT-583815-SelfCancellation.versetest | SKIP_PLATFORM | verse-typescript: undefined-identifier: "event" is not defined. (line 5, column 21) |
| Bugs/FORT-585106-WriteLogicCauseCompilerToAssert.versetest | PASS_EXPECT | expected ")" to close a for header, found ":" |
| Bugs/FORT-586526-PrematureRuntimeTypePurge.versetest | PASS |  |
| Bugs/FORT-590869-NamedWithDefaultCoercion.versetest | PASS |  |
| Bugs/FORT-592189-MaybeCoerceToTypeCrash.versetest | PASS_EXPECT | inconsistent indentation inside a member body |
| Bugs/FORT-623803-STMRollbackAfterReturn.versetest | PASS |  |
| Bugs/FORT-635190-AssertIndexingContainerAfterRuntimeError.versetest | PASS |  |
| Bugs/FORT-642876-CollidingCoercedOverrideNames.versetest | FAIL_ANALYZE | verse-typescript: duplicate-definition: "Test1" is already defined in this scope. (line 122, column 1) |
| Bugs/FORT-687100-Mix-comma-and-semicolon-in-archetype-instantiation.versetest | PASS_EXPECT | expected "}" to close an archetype instantiation, found "Newline" |
| Bugs/FORT-713493-CaseTypeError.versetest | PASS_EXPECT | inconsistent indentation inside a block |
| Bugs/FORT-713847-RaceCoerce.versetest | FAIL_PARSE | expected ":" after the concurrency keyword, found "{" |
| Bugs/FORT-720968-DetectInaccessibleTypesAcrossPackagesWithDifferentUploadedAtVersions.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "vpackage" is not defined. (line 4, column 5) |
| Bugs/FORT-721882-CallingFunctionWithNullObject.versetest | PASS |  |
| Bugs/FORT-722788-LookupBindingDataOfFunctionInModulePart.versetest | FAIL_PARSE | expected "=" after a typed definition's type, found ")" |
| Bugs/FORT-734038-CrashAfterReportingAnErrorRelatedToNamedParameters.versetest | PASS_EXPECT | expected ")" to close a parameter list, found "->" |
| Bugs/FORT-741838-SuccessFailureParametricTypes.versetest | SKIP_PLATFORM | verse-typescript: undefined-identifier: "TestDangerousTypePassing" is not defined. (line 6, column 45) |
| Bugs/FORT-743839-SetMapWithIfExpr.versetest | FAIL_PARSE | unexpected token "=>" |
| Bugs/FORT-744399-DefaultTupleFieldsCrashComplier.versetest | PASS_EXPECT | expected "=" after a typed definition's type, found "{" |
| Bugs/FORT-746888-CodegenGeneratesDuplicateLocalPropertyNames.versetest | PASS |  |
| Bugs/FORT-760026-NonUniquePropertyNamesInSuspendsFunction.versetest | PASS |  |
| Bugs/FORT-763813-CrashIfClassInheritFromStruct.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 3, column 1) |
| Bugs/FORT-779650-LocalVarCompoundAssignmentRollbackMemoryCorruption.versetest | FAIL_PARSE | expected "(" after "if", found "{" |
| Bugs/FORT-779858-CrashDeltaSerializingAgainstUninitializedDynamicallyTypedValue.versetest | PASS |  |
| Bugs/FORT-793952-CaseInsensitiveNameCollisions.versetest | SKIP_DSL | verse-typescript: undefined-identifier: "assert_link_valid" is not defined. (line 19, column 1) |
| Bugs/FORT-861412-ImprovedErrorMessage.versetest | PASS_EXPECT | expected ":" after "module", found "{" |
| Bugs/FORT-889314-InterfaceFieldOverriddenWithGetterSetterBroken.versetest | FAIL_PARSE | expected an identifier, found "<" |
| Bugs/FORT-951162-CantQualifyPropertiesOfParametricClasses.versetest | PASS_EXPECT | expected an identifier, found "(" |
| Bugs/FORT-976754-GetterSetter.versetest | FAIL_PARSE | expected an identifier, found "<" |
| Bugs/FORT-987013-MissingUploadedAtFNVersion.versetest | FAIL_EXPECT |  |
| Bugs/FORT-995029-CrashHashingDynamicallyTypedMapKey.versetest | FAIL_ANALYZE | verse-typescript: undefined-identifier: "tuple" is not defined. (line 4, column 7) |
| Bugs/FunctionWithoutExclamationPoint.versetest | FAIL_PARSE | expected an identifier, found "EOF" |
| Bugs/IteratingOverDataMemberArray.versetest | PASS |  |
| Bugs/LogicalNot.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_syntax_error" is not defined. (line 4, column 1) |
| Bugs/ParameterCountCrash.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 3, column 1) |
| Bugs/SOL-1729-MakeAttributesForwardCompatible.versetest | PASS_EXPECT | inconsistent indentation at top level |
| Bugs/SOL-1736-AssertionFailuresWithArrayConcatenation.versetest | PASS |  |
| Bugs/SOL-1758-LoopUsesResultOfLastSubexpression.versetest | PASS |  |
| Bugs/SOL-1830-LocalVariablesCanEscape.versetest | PASS_EXPECT | expected "}" to close a logic coercion, found "," |
| Bugs/SOL-1924-RaceDeferSynchronization.versetest | SKIP_PLATFORM | verse-typescript: undefined-identifier: "LogEvent" is not defined. (line 7, column 13) |
| Bugs/SOL-1928-CallMethodOnResultOfCallToUndefinedFunction.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 3, column 1) |
| Bugs/SOL-1957-InterfaceMethodReturningStructAssert.versetest | PASS |  |
| Bugs/SOL-1987-IfDoesNotDetectNestedConditional.versetest | PASS_EXPECT | expected ":" after "loop", found "{" |
| Bugs/SOL-2270-ExtensionalFloats.versetest | FAIL_RUN | SWEEP_RUN_ERROR: assert failed at line 4 |
| Bugs/SOL-2336-LoopReturn.versetest | PASS |  |
| Bugs/SOL-2577-ConstructorOverloadAmbiguity.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 3, column 1) |
| Bugs/SOL-2584-AbstractFunctionInModule.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 3, column 1) |
| Bugs/SOL-2620-AssignmentWithoutElement.versetest | PASS_EXPECT | unexpected token ":" |
| Bugs/SOL-2731-InvocationStructContext.versetest | PASS |  |
| Bugs/SOL-2957-NullableObjectLocal.versetest | PASS |  |
| Bugs/SOL-3059-HeapBufferOverflowBugInArrayConcatenation.versetest | PASS |  |
| Bugs/SOL-3104-IncorrectFunctionQualificationCrashCompiler.versetest | PASS_EXPECT | expected an identifier, found "(" |
| Bugs/SOL-3250-AssertionFailureWhenOverridingTheSameFunctionTwice.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 3, column 1) |
| Bugs/SOL-3293-ConstructingAnInstanceWhileInitializingItsDefaults.versetest | PASS_EXPECT | unexpected token ")" |
| Bugs/SOL-3300-IncorrectCloningOfUniqueObject.versetest | FAIL_PARSE | expected "(" after "if", found "{" |
| Bugs/SOL-3366-MakeClassesConcreteByDefault.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 8, column 1) |
| Bugs/SOL-3422-CyclicInterfacesAndClasses.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 3, column 1) |
| Bugs/SOL-3515-CallingExtensionMethodWithoutSelf.versetest | PASS_EXPECT | expected ")" to close the argument list, found ":" |
| Bugs/SOL-3563-DontStackOverflowOnCyclicInterfaces.versetest | PASS_EXPECT | unexpected token "BlockStart" |
| Bugs/SOL-3564-CallingSuperClassMethodFromOverriddenMethod.versetest | PASS_EXPECT | expected an identifier, found "(" |
| Bugs/SOL-3628-SuspendsMethodSuperCall.versetest | PASS |  |
| Bugs/SOL-3629-SuspendsMethodEffectSubtype.versetest | PASS |  |
| Bugs/SOL-3662-LineCommentEndsIndentedBlock.versetest | FAIL_ANALYZE | emit: expression kind "ClassDecl" is not supported |
| Bugs/SOL-3729-UnidentifiedIdentInCaseCondition.versetest | PASS_EXPECT | unexpected keyword "case" |
| Bugs/SOL-3731-CoercionOfParametricFieldOverrides.versetest | FAIL_ANALYZE | verse-typescript: duplicate-definition: "Field" is already defined in this scope. (line 18, column 48) |
| Bugs/SOL-3732-PartialModuleParametricClassAssert.versetest | PASS |  |
| Bugs/SOL-3734-UnicodeCausesCompilerErrors.versetest | FAIL_ANALYZE | verse-typescript: undefined-identifier: "Localize" is not defined. (line 7, column 4) |
| Bugs/SOL-3793-StackingSuperQualifiers.versetest | PASS_EXPECT | expected ")" to close a parenthesized expression, found ":" |
| Bugs/SOL-3799-AddToMembersWhileIteratingOverThem.versetest | PASS |  |
| Bugs/SOL-3819-DefinitionsInTypeSpecifiers.versetest | PASS_EXPECT | expected a type, found "(" |
| Bugs/SOL-3825-IsComparableShouldHandleCycles.versetest | PASS_EXPECT | expected a type, found "0" |
| Bugs/SOL-3887-MessageArray.versetest | FAIL_ANALYZE | verse-typescript: undefined-identifier: "Localize" is not defined. (line 12, column 2) |
| Bugs/SOL-3911-SuspendsArgumentAsForIterable.versetest | FAIL_PARSE | unexpected token "." |
| Bugs/SOL-4107-StmWritesPoppedLocalVar.versetest | FAIL_ANALYZE | verse-typescript: undefined-identifier: "ConcatenateMaps" is not defined. (line 39, column 22) |
| Bugs/SOL-4137-MemoryLeakCreatingA3dArray.versetest | FAIL_PARSE | unexpected token "BlockStart" |
| Bugs/SOL-4170-DefinitionAstNodeUseAfterFree.versetest | PASS_EXPECT | inconsistent indentation inside a block |
| Bugs/SOL-4171-CallStackOverflow.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 5, column 1) |
| Bugs/SOL-4194-AssertOnMalformedCaseContainingDataDefinition.versetest | PASS_EXPECT | unexpected keyword "case" |
| Bugs/SOL-4196-ErrCauseEnsureFailure.versetest | PASS |  |
| Bugs/SOL-4199-BreakFromIf.versetest | PASS_EXPECT | expected "(" after "for", found ":" |
| Bugs/SOL-4204-MapPartialWrite.versetest | PASS |  |
| Bugs/SOL-4208-OverrideWithVar.versetest | PASS_EXPECT | inconsistent indentation inside a block |
| Bugs/SOL-4209-SuspendingSubexpressionsOfSpawnedInvocation.versetest | PASS_EXPECT | inconsistent indentation inside a block |
| Bugs/SOL-4266-RaceContinuationExecution.versetest | SKIP_PLATFORM | verse-typescript: undefined-identifier: "event" is not defined. (line 8, column 15) |
| Bugs/SOL-4284-InfiniteLoopTriggersUObjectLimit.versetest | FAIL_PARSE | expected ":" after "loop", found "{" |
| Bugs/SOL-4289-SyncUninitializedLocalArray.versetest | SKIP_PLATFORM | verse-typescript: undefined-identifier: "CoroUtils" is not defined. (line 7, column 13) |
| Bugs/SOL-4332-BranchRace.versetest | SKIP_PLATFORM | verse-typescript: undefined-identifier: "LogEvent" is not defined. (line 10, column 5) |
| Bugs/SOL-4339-CallingConstructorsForUStructs.versetest | FAIL_PARSE | expected "}" to close a member body, found "Newline" |
| Bugs/SOL-4357-TypeType.versetest | PASS_EXPECT | expected a type, found "true" |
| Bugs/SOL-4389-VerseTypeInitializationDoesNotProperlyHandleInitializationOverrides.versetest | FAIL_PARSE | expected "}" to close a member body, found "Newline" |
| Bugs/SOL-4527-CoercedInterfaceOverride.versetest | PASS |  |
| Bugs/SOL-5386-CrashUsingSuperToCallOverrideInParametricClass.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 14, column 1) |
| Bugs/SOL-5452-NullDereferenceAfterRuntimeError.versetest | PASS |  |
| Bugs/SOL-5477-CrashInGenClassDefinition.versetest | FAIL_EXPECT |  |
| Bugs/SOL-5496-CaseCodeBlocksWithoutScopes.versetest | PASS_EXPECT | unexpected keyword "case" |
| Bugs/SOL-5551-UsingTypeAlias.versetest.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 3, column 1) |
| Bugs/SOL-5564-PublicOverrideOfDefinitionInNonPublicScope.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 3, column 1) |
| Bugs/SOL-5706-CompilerCrashWhenUsingSyncExpressionInCertainCircumstances.versetest | PASS_EXPECT | expected ":" after the concurrency keyword, found "(" |
| Bugs/SOL-5777-AutoRTFMForLoopCrash.versetest | FAIL_PARSE | expected "(" after "for", found ":" |
| Bugs/SOL-5838-JoinOfClassesWithCommonBaseClassWithInterfaceInheritance.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 13, column 1) |
| Bugs/SOL-5880-CrashOnArchetypeWithMixedCommasAndSemicolons.versetest | PASS |  |
| Bugs/SOL-5951-AssertOnForAsArchetypeConstructionSubexpression.versetest | PASS |  |
| Bugs/SOL-5982-ConcatEqualsAndTransactions.versetest | PASS |  |
| Bugs/SOL-5983-TypeSystemEscapeUsingFalse.versetest | PASS_EXPECT | expected a type, found "false" |
| Bugs/SOL-6109-OverloadedFunctionNotUsed.versetest | PASS_EXPECT | inconsistent indentation inside a member body |
| Bugs/SOL-6116-DiamondInheritance.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 3, column 1) |
| Bugs/SOL-6137-ConcurrencyMacrosNotIntroducingScope.versetest | PASS_EXPECT | expected ")" to close the argument list, found ":" |
| Bugs/SOL-6177-SubtypingIgnoresInheritedMembers.versetest | FAIL_EXPECT |  |
| Bugs/SOL-6529-WarnAboutAlwaysFailingContainerLookups.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 22, column 1) |
| Bugs/SOL-6739-ParametricTypeMeetAndJoin.versetest | PASS_EXPECT | expected "=" after a typed definition's type, found "where" |
| Bugs/SOL-6934-OptionTypeIgnoresHashabilityOfValue.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "vpackage" is not defined. (line 3, column 29) |
| Bugs/SOL-6945-JoinOfTupleOfNamedElementsAndArray.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 3, column 1) |
| Bugs/SOL-7017-AvailableAttributeOnlyUsesDefinitionPackageVersion.versetest | PASS_EXPECT | expected ":" after a field name, found "{" |
| Bugs/SOL-7079-IllegalQualifiedName.versetest | PASS_EXPECT | inconsistent indentation inside a module body |
| Bugs/SOL-7157-CoercingRationalToAny.versetest | PASS |  |
| Bugs/SOL-7231-NamedParameterMeet.versetest | FAIL_PARSE | expected "{" after "option", found ":" |
| Bugs/SOL-7388-TaskGroupCorruption.versetest | PASS |  |
| Bugs/SOL-7459-OverridingAnInterfaceVariableWithANativeVariableIsNotSupported.versetest | PASS_EXPECT | expected an identifier, found "(" |
| Bugs/SOL-7475-dynamic-casting-through-CTypeVariable.versetest | PASS_EXPECT | unexpected token ")" |
| Bugs/SOL-7503-ProblemWithQualification.versetest | FAIL_PARSE | expected an identifier, found "(" |
| Bugs/SOL-7523-NoEnsureAfterGlitchForIncorrectDynamicCast.versetest | PASS_EXPECT | unexpected token ")" |
| Bugs/SOL-7549-QualifiedNamesNeedQualifiedParameterTypes.versetest | FAIL_PARSE | expected a type, found "(" |
| Bugs/SOL-7578-OverrideOfFinalParametricFields.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 3, column 1) |
| Bugs/SOL-7579-LocalQualifierIsAllowedForMethodsInParametricClass.versetest | PASS_EXPECT | inconsistent indentation inside a block |
| Bugs/SOL-7778_EnumeratorsAliasingReservedWords.versetest | PASS_EXPECT | expected an identifier, found "for" |
| Bugs/SOL-7781-ConcreteClassDoesntEnforceDefaultValuesForInterfaceFields.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 6, column 1) |
| Bugs/SOL-7849-CannotAccessDataFieldsInParametricInterfaces.versetest | FAIL_ANALYZE | verse-typescript: duplicate-definition: "i" is already defined in this scope. (line 6, column 1) |
| Bugs/SOL-7898-DisambiguateSuperTypesByAccess.versetest | PASS_EXPECT | expected ":" after "module", found "{" |
| Bugs/SOL-8109-ParserStackOverflow.versetest | PASS |  |
| Bugs/SOL-8137-AttributeLocalizesIsNotAllowedOnLocalVariables.versetest | PASS_EXPECT | expected "}" to close an archetype instantiation, found ":" |
| Bugs/SOL-8267-InterfaceDefaultsAreNotReinstantiated.versetest | SKIP_PLATFORM | verse-typescript: undefined-identifier: "no_defun_easy" is not defined. (line 46, column 28) |
| Bugs/SOL-8302-CastableSubtypeFailsWithInterfaces.versetest | FAIL_PARSE | inconsistent indentation inside a member body |
| Bugs/SOL-8380-InterfaceAccessorsNativeFailed.versetest | SKIP_PLATFORM | verse-typescript: undefined-identifier: "SOL8380_class_only_accessors" is not defined. (line 8, column 45) |
| Bugs/SOL-8527-DefaultInitializerGlobalObject.versetest | PASS |  |
| Bugs/SOL-8557-InitializeVarMissesDefDest.versetest | FAIL_PARSE | expected "}" to close an option literal, found ":" |
| Bugs/SOL-8558-RequireConcreteForNativeSetter.versetest | FAIL_PARSE | expected "}" to close an option literal, found ":" |
| Bugs/SOL-8627-concrete_subtype-effects.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 3, column 1) |
| Bugs/SOL-8722-InterfaceConstructionEffectLeak.versetest | PASS_EXPECT | expected "}" to close an archetype instantiation, found ";" |
| Bugs/SOL-8768-QualificationOfExtensionFields.versetest | FAIL_PARSE | expected "=" after a typed definition's type, found ")" |
| Bugs/SOL-8814-OverrideOfExperimentalDefinitionIsNotUseOfExperimental.versetest | PASS_EXPECT | expected ":" after a field name, found "Newline" |
| Bugs/SOL-8836-RepeatedInstantiation.versetest | FAIL_ANALYZE | verse-typescript: undefined-identifier: "subscribable_event_intrnl" is not defined. (line 6, column 53) |
| Bugs/SOL-8891-StringNativeConversion.versetest | FAIL_ANALYZE | verse-typescript: undefined-identifier: "ToInteger" is not defined. (line 9, column 5) |
| Bugs/SOL-8918-PartialModuleModuleLevelFunctionFailure.versetest | FAIL_ANALYZE | verse-typescript: undefined-identifier: "assert_link_valid" is not defined. (line 3, column 1) |
| Bugs/SOL-9061-DocCommentsOnQualifiedIdentifiers.versetest | FAIL_PARSE | expected ":" or "{" to start an enum body |
| Bugs/TwoMethodsWithSameName.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 3, column 1) |
| Bugs/TypeFormerAsExpression.versetest | PASS_EXPECT | expected "}" to close an archetype instantiation, found ";" |
| Bugs/TypeSpecOnUnnamedParameter.versetest | PASS |  |
| Bugs/UE-234933-InterfaceIssues.versetest | SKIP_PLATFORM | verse-typescript: undefined-identifier: "UE234933_interface" is not defined. (line 9, column 25) |
| Bugs/UndefinedNative.versetest | PASS |  |
| Bugs/UpcastDataMemberAccess.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 3, column 1) |
| Bugs/VariableShadowing.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 4, column 1) |
| CanCallerAccessEpicInternal/Async.versetest | SKIP_PLATFORM | verse-typescript: undefined-identifier: "vpackage" is not defined. (line 11, column 1) |
| CanCallerAccessEpicInternal/Basic.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "vpackage" is not defined. (line 8, column 1) |
| CanCallerAccessEpicInternal/Native.versetest | SKIP_PLATFORM | verse-typescript: undefined-identifier: "vpackage" is not defined. (line 13, column 1) |
| CanCallerAccessEpicInternal/NativeCallback.versetest | SKIP_PLATFORM | verse-typescript: undefined-identifier: "vpackage" is not defined. (line 15, column 1) |
| CanCallerAccessEpicInternal/Spawn.versetest | SKIP_PLATFORM | verse-typescript: undefined-identifier: "vpackage" is not defined. (line 9, column 1) |
| CanCallerAccessEpicInternal/SpawnRoot.versetest | SKIP_PLATFORM | verse-typescript: undefined-identifier: "vpackage" is not defined. (line 11, column 1) |
| Cast.versetest | PASS_EXPECT | expected "}" to close an archetype instantiation, found ";" |
| Castable.versetest | PASS_EXPECT | expected ":" after "module", found "<" |
| Classes/AccessSpecifiers.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_valid" is not defined. (line 4, column 1) |
| Classes/Class.versetest | PASS_EXPECT | expected ":" or "{" to start a member body |
| Classes/ClassBlockClause.versetest | PASS_EXPECT | expected ":" after "block", found "{" |
| Classes/Constructor.versetest | PASS_EXPECT | inconsistent indentation inside a block |
| Classes/DataInheritence.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 28, column 1) |
| Classes/IdentifierSuper.versetest | FAIL_ANALYZE | verse-typescript: undefined-identifier: "super" is not defined. (line 16, column 13) |
| Classes/Inheritance.versetest | PASS_EXPECT | expected "}" to close an archetype instantiation, found ";" |
| Classes/MethodInheritance.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "CoroUtils" is not defined. (line 10, column 37) |
| Classes/QualifiedMethodInheritance.versetest | PASS_EXPECT | expected an identifier, found "(" |
| Classes/SelfInheritance.versetest | PASS_EXPECT | expected "}" to close an archetype instantiation, found ";" |
| Classes/Struct.versetest | PASS_EXPECT | expected "}" to close an archetype instantiation, found ";" |
| Classes/VarPointingToClass.versetest | FAIL_ANALYZE | emit: indexing requires exactly one argument |
| ClassifiableSubset.versetest | PASS_EXPECT | unexpected token ")" |
| closed.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 3, column 1) |
| CoercedOverrides.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 4, column 1) |
| Comparable.versetest | PASS_EXPECT | inconsistent indentation inside an enum body |
| ComparableInterface.versetest | PASS_EXPECT | verse-typescript: duplicate-definition: "Method2" is already defined in this scope. (line 44, column 9) |
| CompatibilityConstraints.versetest | PASS_EXPECT | expected ":" after "module", found "{" |
| ComputationLimit.versetest | FAIL_ANALYZE | emit: expression kind "LoopExpr" is not supported |
| Coroutines/Concurrency.versetest | PASS_EXPECT | unexpected token "Newline" |
| Coroutines/ConcurrencyEscape.versetest | FAIL_PARSE | expected ")" to close a parameter list, found ":=" |
| Coroutines/Flow.versetest | SKIP_PLATFORM | verse-typescript: undefined-identifier: "CoroUtils" is not defined. (line 10, column 5) |
| Coroutines/IteratedPrimitives.versetest | PASS_EXPECT | expected ":" after the concurrency keyword, found "(" |
| Coroutines/Loop.versetest | FAIL_PARSE | expected ":" after "loop", found "{" |
| Coroutines/ParamAlignment.versetest | FAIL_ANALYZE | verse-typescript: undefined-identifier: "ParamAlignment" is not defined. (line 8, column 14) |
| Coroutines/SelfCancel.versetest | SKIP_PLATFORM | verse-typescript: undefined-identifier: "event" is not defined. (line 5, column 30) |
| Coroutines/SpawnAndTask.versetest | PASS_EXPECT | expected ")" to close the argument list, found "break" |
| CyclicReferences.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 3, column 1) |
| DataMemberValidation.versetest | FAIL_ANALYZE | verse-typescript: undefined-identifier: "MakeObjectWithNullField" is not defined. (line 7, column 15) |
| DebugStackTrace.versetest | FAIL_PARSE | inconsistent indentation inside a block |
| DebugStackTrace/FrameOrder.versetest | SKIP_PLATFORM | verse-typescript: undefined-identifier: "DebugStackTrace" is not defined. (line 10, column 5) |
| DebugStackTrace/Recursion.versetest | FAIL_PARSE | unexpected token "." |
| DebugStackTrace/Spawn.versetest | SKIP_PLATFORM | verse-typescript: undefined-identifier: "DebugStackTrace" is not defined. (line 12, column 19) |
| DebugStackTrace/When.versetest | SKIP_PLATFORM | verse-typescript: undefined-identifier: "DebugStackTrace" is not defined. (line 11, column 19) |
| DefaultNamed.versetest | PASS_EXPECT | expected ")" to close the argument list, found ":" |
| Definitions.versetest | PASS_EXPECT | expected ":" after a field name, found "=" |
| DigestGeneration.versetest | FAIL_PARSE | expected ")" to close the argument list, found ":=" |
| DigestVisibility.versetest | PASS_EXPECT | expected an identifier, found "BlockEnd" |
| Duplication.versetest | SKIP_PLATFORM | verse-typescript: undefined-identifier: "duplication_test_inner_base" is not defined. (line 4, column 11) |
| DynamicallyTypedSubobjectInstantiation.versetest | FAIL_PARSE | expected ")" to close a generic type argument list, found "->" |
| Effects.versetest | FAIL_EXPECT |  |
| Enum.versetest | PASS_EXPECT | expected ":" or "{" to start an enum body |
| EnumCompare.versetest | PASS |  |
| Escape.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 4, column 1) |
| EvaluationOrder.versetest | SKIP_PLATFORM | verse-typescript: undefined-identifier: "CoroUtils" is not defined. (line 6, column 5) |
| Event.versetest | SKIP_PLATFORM | verse-typescript: undefined-identifier: "event" is not defined. (line 25, column 10) |
| EventShouldBeCallable.versetest | SKIP_PLATFORM | verse-typescript: undefined-identifier: "event" is not defined. (line 6, column 30) |
| Exercises/BalancedBinaryTree.versetest | FAIL_ANALYZE | verse-typescript: undefined-identifier: "Abs" is not defined. (line 55, column 22) |
| Exercises/BinaryTreeInorderTraversalRecursive.versetest | FAIL_ANALYZE | emit: archetype construction is supported only for known struct or class types |
| Exercises/EpicProgrammingAssessmentBinarySearch.versetest | FAIL_ANALYZE | verse-typescript: undefined-identifier: "Floor" is not defined. (line 43, column 22) |
| Exercises/SameTree.versetest | FAIL_ANALYZE | verse-typescript: duplicate-definition: "p" is already defined in this scope. (line 41, column 50) |
| Exercises/TwoSum.versetest | FAIL_PARSE | expected "=" in a var declaration, found ":=" |
| ExtensionFields.versetest | PASS_EXPECT | expected "=" after a typed definition's type, found ")" |
| Failure.versetest | FAIL_ANALYZE | verse-typescript: duplicate-definition: "x" is already defined in this scope. (line 26, column 36) |
| Features/DefaultValueAssignment.versetest | PASS_EXPECT | expected ":" after "module", found "{" |
| FlowControl/Break.versetest | PASS_EXPECT | expected ":" after "loop", found "{" |
| FlowControl/Case.versetest | PASS_EXPECT | unexpected keyword "case" |
| FlowControl/Concurrency/branch.versetest | PASS_EXPECT | expected ":" after "defer", found "{" |
| FlowControl/Continue.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_syntax_error" is not defined. (line 4, column 1) |
| FlowControl/defer.versetest | PASS_EXPECT | expected ":" after "defer", found "{" |
| FlowControl/first.versetest | PASS_EXPECT | expected ")" to close the argument list, found "->" |
| FlowControl/for.versetest | PASS_EXPECT | expected ")" to close a for header, found ":=" |
| FlowControl/If.versetest | PASS_EXPECT | unexpected token "Newline" |
| FlowControl/IfDecidesErrors.versetest | PASS_EXPECT | unexpected token ":" |
| FlowControl/Reachability.versetest | PASS_EXPECT | expected ")" to close the argument list, found "return" |
| FlowControl/Return.versetest | PASS_EXPECT | expected ")" to close the argument list, found ":" |
| FlowControl/Yield.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_syntax_error" is not defined. (line 4, column 1) |
| Function.versetest | PASS_EXPECT | unexpected token ":" |
| FunctionAsType.versetest | PASS_EXPECT | expected ":" after a var name, found "Z" |
| FunctionTypes.versetest | PASS_EXPECT | expected ")" to close the argument list, found "return" |
| GenerateFunctionForParametricClass.versetest | SKIP_PLATFORM | verse-typescript: undefined-identifier: "TestUtils" is not defined. (line 11, column 5) |
| GenerateFunctionForParametricInterface.versetest | PASS |  |
| generators.versetest | PASS_EXPECT | expected "=" after a typed definition's type, found "[" |
| GetCastableFinalSuperClass.versetest | FAIL_EXPECT |  |
| GetSecondsSinceEpoch.versetest | SKIP_PLATFORM | verse-typescript: undefined-identifier: "GetSecondsSinceEpoch" is not defined. (line 6, column 10) |
| GlobalVariables.versetest | PASS_EXPECT | expected ":" after a var name, found "<" |
| IndistinctOverloads.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 3, column 1) |
| IntAsRational.versetest | SKIP_PLATFORM | verse-typescript: undefined-identifier: "Floor" is not defined. (line 11, column 8) |
| Interface.versetest | PASS_EXPECT | expected an identifier, found "1" |
| InterfaceAccessVisibility.versetest | PASS_EXPECT | expected ":" after "module", found "{" |
| InterfaceDiamond.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 74, column 1) |
| Interfaces/AccessSpecifiers.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_valid" is not defined. (line 4, column 1) |
| InterfaceWithAccessors.versetest | PASS_EXPECT | verse-typescript: duplicate-definition: "Value" is already defined in this scope. (line 28, column 26) |
| InterfaceWithFields.versetest | FAIL_EXPECT |  |
| Intrinsics/Abs.versetest | PASS_EXPECT | expected "}" to close an archetype instantiation, found ";" |
| Intrinsics/ArrayFind.versetest | PASS |  |
| Intrinsics/ArrayInsert.versetest | PASS |  |
| Intrinsics/ArrayLength.versetest | PASS_EXPECT | inconsistent indentation inside a block |
| Intrinsics/ArrayRemove.versetest | PASS |  |
| Intrinsics/ArrayRemoveAllElements.versetest | PASS |  |
| Intrinsics/ArrayRemoveElement.versetest | PASS |  |
| Intrinsics/ArrayRemoveFirstElement.versetest | PASS |  |
| Intrinsics/ArrayReplaceAll.versetest | PASS |  |
| Intrinsics/ArrayReplaceAllElements.versetest | PASS |  |
| Intrinsics/ArrayReplaceElement.versetest | PASS |  |
| Intrinsics/ArrayReplaceFirstElement.versetest | PASS |  |
| Intrinsics/ArraySlice.versetest | FAIL_PARSE | unexpected token "=" |
| Intrinsics/CharToString.versetest | SKIP_PLATFORM | verse-typescript: undefined-identifier: "ToString" is not defined. (line 5, column 15) |
| Intrinsics/Concatenate.versetest | FAIL_ANALYZE | verse-typescript: undefined-identifier: "Concatenate" is not defined. (line 4, column 8) |
| Intrinsics/ConcatenateMaps.versetest | FAIL_PARSE | unexpected token "Newline" |
| Intrinsics/Err.versetest | PASS |  |
| Intrinsics/FloatToString.versetest | SKIP_PLATFORM | verse-typescript: undefined-identifier: "ToString" is not defined. (line 5, column 15) |
| Intrinsics/IntToString.versetest | SKIP_PLATFORM | verse-typescript: undefined-identifier: "ToString" is not defined. (line 5, column 15) |
| Intrinsics/MapLength.versetest | PASS |  |
| Intrinsics/StringLength.versetest | PASS |  |
| Intrinsics/StringToString.versetest | SKIP_PLATFORM | verse-typescript: undefined-identifier: "ToString" is not defined. (line 5, column 15) |
| Intrinsics/ToDiagnostic.versetest | FAIL_PARSE | expected "=" after a typed definition's type, found "where" |
| LengthOptimizationSafety.versetest | SKIP_PLATFORM | verse-typescript: undefined-identifier: "native_deeply_mutable" is not defined. (line 26, column 10) |
| LenientClassConstruction.versetest | FAIL_ANALYZE | verse-typescript: undefined-identifier: "c_test" is not defined. (line 47, column 10) |
| Literals/Char.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_syntax_error" is not defined. (line 5, column 1) |
| Literals/Float.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 42, column 1) |
| Literals/Function.versetest | PASS_EXPECT | expected "=" after a typed definition's type, found ")" |
| Literals/Int.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_valid_syntax" is not defined. (line 120, column 1) |
| Literals/Logic.versetest | PASS_EXPECT | expected "}" to close a logic coercion, found ";" |
| Literals/Path.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_valid_syntax" is not defined. (line 5, column 1) |
| Literals/String.versetest | PASS_EXPECT | unexpected token "}" |
| LiveVariables.versetest | PASS_EXPECT | expected an assignment operator in a set expression |
| Localization.versetest | PASS_EXPECT | expected an identifier, found "(" |
| LocalizationJoin.versetest | SKIP_PLATFORM | verse-typescript: undefined-identifier: "Localize" is not defined. (line 19, column 19) |
| MacroForms.versetest | PASS_EXPECT | unexpected token "." |
| Map.versetest | PASS_EXPECT | expected a type, found "false" |
| MapOrder.versetest | PASS |  |
| Math/Bitwise.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "BitAnd" is not defined. (line 5, column 10) |
| Math/Math.versetest | FAIL_PARSE | expected ")" to close a for header, found ":" |
| Math/MaxFloat.versetest | FAIL_ANALYZE | verse-typescript: undefined-identifier: "Max" is not defined. (line 4, column 10) |
| Math/MaxInt.versetest | FAIL_ANALYZE | verse-typescript: undefined-identifier: "Max" is not defined. (line 4, column 10) |
| Math/MinFloat.versetest | FAIL_ANALYZE | verse-typescript: undefined-identifier: "Min" is not defined. (line 4, column 10) |
| Math/MinInt.versetest | FAIL_ANALYZE | verse-typescript: undefined-identifier: "Min" is not defined. (line 4, column 10) |
| MetatypeConcreteSubtype.versetest | PASS_EXPECT | expected "=" after a typed definition's type, found "Newline" |
| Modules/AccessSpecifiers.versetest | PASS_EXPECT | expected an identifier, found "BlockEnd" |
| Modules/Import.versetest | PASS_EXPECT | unexpected token "BlockEnd" |
| Modules/Module.versetest | PASS_EXPECT | expected ":" after "module", found "{" |
| Modules/ModuleDefinitions.versetest | PASS_EXPECT | expected an identifier, found "(" |
| Modules/ModuleScopedInstances.versetest | PASS |  |
| Modules/PartialModuleDefinitions.versetest | PASS_EXPECT | unexpected token "BlockEnd" |
| Modules/Using.versetest | PASS_EXPECT | unexpected token "BlockEnd" |
| Modules/Using2.versetest | PASS_EXPECT | inconsistent indentation at top level |
| Mutability.versetest | PASS_EXPECT | expected "}" to close an archetype instantiation, found ";" |
| NamedParameterOverloads.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 3, column 1) |
| NamedParamsFromNative.versetest | FAIL_ANALYZE | verse-typescript: undefined-identifier: "test_interface" is not defined. (line 4, column 22) |
| NamesReservedForFuture.versetest | PASS_EXPECT | expected "(" after a function name, found ":" |
| NativeDeepMutability.versetest | FAIL_PARSE | expected "]" to close the argument list, found ";" |
| NativePropertyRequiresNativeClass.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 7, column 1) |
| NativePropertyRollback.versetest | SKIP_PLATFORM | verse-typescript: undefined-identifier: "native_property_rollback_test" is not defined. (line 5, column 10) |
| NativePropertyWriteHook.versetest | FAIL_ANALYZE | verse-typescript: undefined-identifier: "external" is not defined. (line 14, column 45) |
| NestedArrays.versetest | PASS |  |
| NestedFunctions.versetest | PASS_EXPECT | expected "}" to close an archetype instantiation, found "assert" |
| NestedNamedTupleParameters.versetest | PASS_EXPECT | expected an identifier, found "(" |
| NestedObjects.versetest | FAIL_ANALYZE | verse-typescript: duplicate-definition: "A" is already defined in this scope. (line 18, column 6) |
| NestedTupleParameters.versetest | PASS_EXPECT | expected an identifier, found "(" |
| ObjectToJson.versetest | FAIL_PARSE | unexpected token ")" |
| Operators/Associativity.versetest | FAIL_PARSE | unexpected token "=" |
| Operators/At.versetest | PASS_EXPECT | inconsistent indentation inside a block |
| Operators/BinaryAddArray.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 39, column 1) |
| Operators/BinaryAddFloat.versetest | SKIP_PLATFORM | verse-typescript: undefined-identifier: "DoubleMax" is not defined. (line 33, column 8) |
| Operators/BinaryAddInt.versetest | FAIL_PARSE | expected a type, found "EOF" |
| Operators/BinaryAddString.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 18, column 1) |
| Operators/BinaryArrow.versetest | PASS_EXPECT | expected "=" after a typed definition's type, found "->" |
| Operators/BinaryDivFloat.versetest | SKIP_PLATFORM | verse-typescript: undefined-identifier: "SmallestNormal" is not defined. (line 103, column 16) |
| Operators/BinaryDivInt.versetest | FAIL_ANALYZE | verse-typescript: undefined-identifier: "Floor" is not defined. (line 3, column 8) |
| Operators/BinaryMulFloat.versetest | SKIP_PLATFORM | verse-typescript: undefined-identifier: "DoubleMax" is not defined. (line 47, column 8) |
| Operators/BinaryMulInt.versetest | PASS |  |
| Operators/BinaryOps.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_syntax_error" is not defined. (line 3, column 1) |
| Operators/BinarySubFloat.versetest | SKIP_PLATFORM | verse-typescript: undefined-identifier: "DoubleMax" is not defined. (line 21, column 8) |
| Operators/BinarySubInt.versetest | PASS |  |
| Operators/BoolQuery.versetest | FAIL_ANALYZE | verse-typescript: undefined-identifier: "memberBool" is not defined. (line 12, column 26) |
| Operators/CompareArray.versetest | PASS_EXPECT | unexpected token "=" |
| Operators/CompareBool.versetest | PASS |  |
| Operators/CompareFloat.versetest | FAIL_PARSE | expected ")" to close a for header, found "->" |
| Operators/CompareInstance.versetest | PASS_EXPECT | expected "}" to close an archetype instantiation, found ";" |
| Operators/CompareInt.versetest | PASS |  |
| Operators/CompareMap.versetest | FAIL_EXPECT |  |
| Operators/CompareOption.versetest | FAIL_PARSE | inconsistent indentation at top level |
| Operators/CompareRational.versetest | FAIL_PARSE | expected ")" to close a for header, found "->" |
| Operators/CompareString.versetest | FAIL_ANALYZE | verse-typescript: undefined-identifier: "comparable" is not defined. (line 26, column 18) |
| Operators/CompareStruct.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "NaN" is not defined. (line 8, column 14) |
| Operators/CompareTuple.versetest | FAIL_PARSE | expected ")" to close a for header, found ":" |
| Operators/CompareTypeChecking.versetest | PASS_EXPECT | expected ")" to close a parenthesized expression, found "}" |
| Operators/DisallowedOperatorDefinitions.versetest | PASS_EXPECT | inconsistent indentation inside a block |
| Operators/InfixIdentifierOperators.versetest | FAIL_EXPECT |  |
| Operators/LogicalAnd.versetest | FAIL_RUN | SWEEP_RUN_ERROR: assert failed at line 29 |
| Operators/LogicalNot.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 13, column 1) |
| Operators/LogicalOr.versetest | PASS_EXPECT | expected "}" to close an archetype instantiation, found ";" |
| Operators/Negate.versetest | FAIL_PARSE | expected "}" to close an archetype instantiation, found ";" |
| Operators/Of.versetest | PASS_EXPECT | inconsistent indentation inside a block |
| Operators/PostAt.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_syntax_error" is not defined. (line 4, column 1) |
| Operators/PostfixCallArray.versetest | FAIL_PARSE | expected ":" after "block", found "{" |
| Operators/PostfixCallMap.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 35, column 1) |
| Operators/PostfixCallString.versetest | PASS |  |
| Operators/Precedence.versetest | PASS |  |
| Operators/PrefixStar.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_syntax_error" is not defined. (line 4, column 1) |
| Option.versetest | PASS_EXPECT | expected ":" after a field name, found "?" |
| OutOfScopeOverloads.versetest | PASS_EXPECT | expected "=" after a typed definition's type, found ")" |
| Overloading.versetest | PASS_EXPECT | expected "}" to close an archetype instantiation, found ";" |
| PackageCycles.versetest | PASS_EXPECT | unexpected keyword "using" |
| ParametricCastingIsDisallowed.versetest | PASS_EXPECT | unexpected token ")" |
| ParametricFunctions.versetest | PASS_EXPECT | inconsistent indentation inside a block |
| ParametricTypes.versetest | PASS_EXPECT | unexpected token ")" |
| Parentheses.versetest | PASS |  |
| Path.versetest | PASS_EXPECT | expected a type, found "BlockEnd" |
| persistable.versetest | PASS_EXPECT | expected ":" or "{" to start an enum body |
| PersistentJson.versetest | PASS_EXPECT | inconsistent indentation inside a module body |
| PersistentJsonSnapshot.versetest | FAIL_PARSE | expected ":" or "{" to start an enum body |
| PersistentJsonSnapshotMacro.versetest | FAIL_PARSE | expected ")" to close the argument list, found ":=" |
| PersonaJson.versetest | FAIL_PARSE | expected an identifier, found "(" |
| Placeholder.versetest | PASS_EXPECT | expected ")" to close the argument list, found ":" |
| Pointers.versetest | FAIL_EXPECT |  |
| PrintScriptCallstack.versetest | FAIL_ANALYZE | verse-typescript: undefined-identifier: "TestPrintScriptCallstack" is not defined. (line 8, column 5) |
| profile_simple.versetest | PASS_EXPECT | inconsistent indentation inside a block |
| QualifiedIdentifier.versetest | PASS_EXPECT | expected "}" to close a member body, found ";" |
| Range.versetest | PASS_EXPECT | unexpected token "Newline" |
| Rational.versetest | PASS_EXPECT | inconsistent indentation inside a block |
| Recursion.versetest | PASS |  |
| ReentrantExceptions.versetest | FAIL_PARSE | expected a type, found "}" |
| Reference.versetest | PASS_EXPECT | expected "}" to close an archetype instantiation, found ";" |
| ReserveDotSpace.versetest | PASS_EXPECT | unexpected keyword "else" |
| ResolvingIdentifiers.versetest | FAIL_ANALYZE | verse-typescript: undefined-identifier: "vpackage" is not defined. (line 5, column 5) |
| RetryTransactionUnderAutoRTFM.versetest | SKIP_PLATFORM | verse-typescript: undefined-identifier: "TestUtils" is not defined. (line 6, column 9) |
| RollbackMutablity.versetest | FAIL_PARSE | expected ")" to close an if condition, found "false" |
| RollbackTortureTest.versetest | FAIL_ANALYZE | verse-typescript: unhandled-failure: A fallible expression must be in a failure context. (line 319, column 10) |
| Roundtrip/Comments.versetest | FAIL_PARSE | expected ")" to close the argument list, found ":" |
| Roundtrip/Definitions.versetest | FAIL_PARSE | expected ")" to close the argument list, found ":" |
| Roundtrip/For.versetest | FAIL_PARSE | expected "}" to close a block, found "," |
| Roundtrip/IfElse.versetest | FAIL_PARSE | unexpected keyword "else" |
| Roundtrip/KnownBugs.versetest | FAIL_PARSE | expected "}" to close a block, found "," |
| Roundtrip/Literals.versetest | FAIL_PARSE | unexpected token "}" |
| Roundtrip/Newlines.versetest | PASS |  |
| Roundtrip/Operators.versetest | FAIL_ANALYZE | verse-typescript: undefined-identifier: "a" is not defined. (line 3, column 18) |
| RuntimeErrors.versetest | FAIL_PARSE | expected a type, found "Newline" |
| RuntimeErrorsAutoRTFMCascadingAbort.versetest | SKIP_PLATFORM | verse-typescript: undefined-identifier: "IsAutoRTFMEnabled" is not defined. (line 5, column 5) |
| RuntimeErrorsAutoRTFMLanguageAbort.versetest | FAIL_ANALYZE | verse-typescript: undefined-identifier: "IsAutoRTFMEnabled" is not defined. (line 5, column 5) |
| RuntimeErrorsAutoRTFMRuntimeAbort.versetest | SKIP_PLATFORM | verse-typescript: undefined-identifier: "TestUtils" is not defined. (line 5, column 5) |
| SamplingProfiler.versetest | FAIL_PARSE | expected "}" to close an archetype instantiation, found "SamplerNoOp" |
| Self.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 22, column 1) |
| SelfClass.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 4, column 1) |
| SemicolonsVsCommas.versetest | PASS_EXPECT | expected "}" to close a block, found "," |
| Serialization/Array.versetest | SKIP_PLATFORM | verse-typescript: undefined-identifier: "serializable_class" is not defined. (line 33, column 23) |
| Serialization/Comparable.versetest | FAIL_PARSE | expected ")" to close a for header, found ":" |
| Serialization/Function.versetest | SKIP_PLATFORM | verse-typescript: undefined-identifier: "serializable_class" is not defined. (line 4, column 43) |
| Serialization/Map.versetest | SKIP_PLATFORM | verse-typescript: undefined-identifier: "DebugPrint" is not defined. (line 13, column 13) |
| Serialization/Option.versetest | FAIL_PARSE | unexpected token "BlockStart" |
| Serialization/Scalar.versetest | SKIP_PLATFORM | verse-typescript: undefined-identifier: "serializable_class" is not defined. (line 6, column 22) |
| Serialization/Struct.versetest | SKIP_PLATFORM | verse-typescript: undefined-identifier: "serializable_class" is not defined. (line 30, column 34) |
| Serialization/Tuple.versetest | SKIP_PLATFORM | verse-typescript: undefined-identifier: "serializable_class" is not defined. (line 9, column 35) |
| ShadowDefinition.versetest | PASS_EXPECT | expected an identifier, found "(" |
| SingleParamArray.versetest | PASS_EXPECT | expected "=" after a typed definition's type, found "{" |
| SingleParamTuple.versetest | FAIL_PARSE | expected ":" after "block", found "{" |
| SoftwareTransactionalMemory.versetest | FAIL_EXPECT |  |
| StmCallbackErrors.versetest | FAIL_PARSE | expected ")" to close an if condition, found ";" |
| StringInterpolationPlus.versetest | FAIL_RUN | SWEEP_RUN_ERROR: assert failed at line 14 |
| Subtype.versetest | PASS_EXPECT | expected "}" to close an archetype instantiation, found ";" |
| Super.versetest | PASS_EXPECT | inconsistent indentation inside a member body |
| TestSubobjectRenaming.versetest | FAIL_PARSE | expected an identifier, found "BlockEnd" |
| TimSyntax.versetest | FAIL_EXPECT |  |
| TransactionalTaskScope.versetest | FAIL_PARSE | expected "}" to close an archetype instantiation, found "assert" |
| Tuple.versetest | PASS_EXPECT | expected "=" after a typed definition's type, found "[" |
| Type.versetest | PASS_EXPECT | expected ")" to close a parameter list, found "{" |
| TypeAlias.versetest | PASS_EXPECT | expected "}" to close an archetype instantiation, found ";" |
| TypeChecking.versetest | PASS_EXPECT | expected "}" to close an archetype instantiation, found ";" |
| TypeParam.versetest | FAIL_PARSE | expected ")" to close the argument list, found "->" |
| TypeSpec.versetest | PASS_EXPECT | expected "=" after a typed definition's type, found "BlockEnd" |
| TypeValue.versetest | SKIP_PLATFORM | verse-typescript: undefined-identifier: "TestUtils" is not defined. (line 18, column 5) |
| Union.versetest | PASS_EXPECT | expected "=" after a typed definition's type, found "}" |
| UnsupportedNativeConstructor.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 3, column 1) |
| upon.versetest | PASS_EXPECT | inconsistent indentation inside a block |
| using-local_scope.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "LogEvent" is not defined. (line 27, column 5) |
| VarAccessSpecifiers.versetest | PASS_EXPECT | expected an identifier, found "<" |
| VarSet.versetest | PASS_EXPECT | expected "=" in a var declaration, found "{" |
| Versions/FN29.30/FN29.30-FinalSpecifierFixes.versetest | PASS_EXPECT | expected "}" to close an archetype instantiation, found ";" |
| Versions/FN29.30/FN29.30-NamedParametersInLocalize.versetest | PASS_EXPECT | expected ")" to close the argument list, found ":" |
| Versions/FN30.00/FN30.00-StricterTestForDefaultValuesInConcreteClasses.versetest | PASS_EXPECT | expected a type, found "false" |
| Versions/FN31.00/FN31.00-ConcurrentMacrosIntroduceScopes.versetest | PASS_EXPECT | expected ")" to close the argument list, found ":" |
| Versions/FN33.00/FN33.00-EnforceCorrectQualifiedNames.versetest | PASS_EXPECT | inconsistent indentation inside a module body |
| Versions/FN33.00/FN33.00-StrictConstructorFunctionInvocation.versetest | FAIL_ANALYZE | verse-typescript: undefined-identifier: "vpackage" is not defined. (line 4, column 5) |
| Versions/FN34.10/FN34.10-DisallowInstanceInAttributeExpression.versetest | PASS_EXPECT | inconsistent indentation inside a block |
| Versions/FN36.00/FN36.00-DetectInaccessibleTypesInParametricTypeArguments.versetest | PASS_EXPECT | expected "}" to close a block, found "," |
| Versions/FN37.00/FN37.00-EnforceCastableTag.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "vpackage" is not defined. (line 4, column 5) |
| Versions/FN37.30/FN37.30-DefaultInitializers.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "vpackage" is not defined. (line 5, column 5) |
| Versions/FN40.00/FN40.00-DisallowGlobalInstancesOfInterfaceVars.versetest | FAIL_PARSE | expected "}" to close an archetype instantiation, found ";" |
| Versions/FN40.00/FN40.00-EnforceEffectChecks.versetest | PASS_EXPECT | expected a type, found "false" |
| Versions/FN40.00/FN40.00-EnforceInterfaceConstructionEffects.versetest | PASS_EXPECT | expected "}" to close an archetype instantiation, found ";" |
| Versions/FN40.00/FN40.00-EnforceInterfaceDataMustBeInitializedOrAccessible.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "vpackage" is not defined. (line 6, column 29) |
| Versions/FN40.00/FN40.00-FixOverrideOfParametricFinalFields.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "vpackage" is not defined. (line 3, column 29) |
| Versions/FN40.00/FN40.00-InheritedFieldsConstrainSubtyping.versetest | FAIL_EXPECT |  |
| Versions/FN41.00/FN41.00-DisableMutableFieldsInParametricInterfaces.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 3, column 1) |
| Versions/FN41.00/FN41.00-FirstAdded.versetest | PASS_EXPECT | expected "(" after "for", found ":" |
| Versions/v1/v1-Local-Qualifiers.versetest | PASS_EXPECT | expected "{" or ":" after "spawn", found "<" |
| Versions/v1/v1-MapLiteralKeysHandleIterationAndFailure.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "assert_semantic_error" is not defined. (line 4, column 1) |
| Versions/v1/v1-Mix-comma-and-semicolon-in-archetype-instantiation.versetest | PASS_EXPECT | expected "}" to close a member body, found ";" |
| Versions/v1/v1-PublicStructFields.versetest | PASS_EXPECT | expected ">" to close a method attribute, found "{" |
| Versions/v1/v1-SetMutatesFailure.versetest | PASS_EXPECT | expected "}" to close an archetype instantiation, found ";" |
| Versions/v1/v1-UniqueAttributeRequiresAllocatesEffect.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "vpackage" is not defined. (line 4, column 29) |
| Versions/v2/CommentsAreIncludedInStringContents.versetest | FAIL_RUN | SWEEP_RUN_ERROR: assert failed at line 5 |
| Versions/v2/v2-CommentsAreIncludedInStringContents.versetest | FAIL_RUN | SWEEP_RUN_ERROR: assert failed at line 5 |
| Versions/v2/v2-NoOctalLiterals.versetest | PASS_EXPECT | expected "=" after a typed definition's type, found "{" |
| Versions/VerseVersions.versetest | PASS_EXPECT | verse-typescript: undefined-identifier: "vpackage" is not defined. (line 4, column 29) |
| Void.versetest | PASS_EXPECT | expected "=" after a typed definition's type, found "->" |
| weak_map.versetest | PASS_EXPECT | inconsistent indentation inside a block |
| WebDataSyncService.versetest | PASS_EXPECT | inconsistent indentation inside a block |
| when.versetest | PASS_EXPECT | inconsistent indentation inside a block |
| Where.versetest | PASS_EXPECT | expected ")" to close a for header, found "where" |
| WhereConstrainedFloats.versetest | PASS_EXPECT | expected "=" after a typed definition's type, found "where" |
| WhereConstrainedInts.versetest | PASS_EXPECT | expected "=" after a typed definition's type, found "where" |

</details>
